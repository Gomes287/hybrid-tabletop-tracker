'use strict';

// Mellon Engine — logical state of the hybrid table.
//
// Physical truth (where a miniature is on the table) and VTT truth (where its
// Roll20 token is) are stored separately. Mellon never trusts Roll20 world
// coordinates as domain state: tokens are interpreted on the canonical grid
// using the validated SPIKE 005 model.
//
// Product rules (decided 2026-12-12):
//   - Roll20 wins. A manual Roll20 move is never overwritten automatically;
//     the table only signals the divergence (OUT_OF_SYNC).
//   - A deliberate physical placement is a new player action and is sent.
//   - Only bound tokens are tracked. Unbound tokens (e.g. remote players) are
//     ignored and never generate noise.
//   - Bindings are never removed automatically; only an explicit unbind does.

const { randomUUID } = require('node:crypto');
const {
  STATUS: GRID_STATUS,
  fromRoll20Geometry,
  toRoll20Geometry,
} = require('../spikes/grid-footprint/grid-footprint');

const SYNC = Object.freeze({
  SYNCED: 'SYNCED',
  PENDING: 'PENDING',
  OUT_OF_SYNC: 'OUT_OF_SYNC',
  LIFTED: 'LIFTED',
  UNKNOWN: 'UNKNOWN',
  TOKEN_MISSING: 'TOKEN_MISSING',
});

const REASON = Object.freeze({
  ROLL20_DIFFERS: 'ROLL20_DIFFERS',
  OFF_GRID: 'OFF_GRID',
  INVALID_FOOTPRINT: 'INVALID_FOOTPRINT',
  OTHER_PAGE: 'OTHER_PAGE',
  NO_PAGE: 'NO_PAGE',
});

class MellonError extends Error {
  constructor(code, message) {
    super(`${code}: ${message}`);
    this.name = 'MellonError';
    this.code = code;
  }
}

class MellonEngine {
  constructor({
    send = () => 0,
    onEvent = () => {},
    now = Date.now,
    createCommandId = randomUUID,
    confirmTimeoutMs = 10000,
    bindings = {},
  } = {}) {
    this.send = send;
    this.onEvent = onEvent;
    this.now = now;
    this.createCommandId = createCommandId;
    this.confirmTimeoutMs = confirmTimeoutMs;

    this.page = null; // { pageId, effectiveCellSize }
    this.tokens = new Map(); // tokenId -> token snapshot
    this.miniatures = new Map(); // miniatureId -> miniature
    this.miniatureIdByTokenId = new Map();
    this.issuedCommands = new Map(); // commandId -> { miniatureId, expiresAt }

    for (const [miniatureId, tokenId] of Object.entries(bindings)) {
      this.bind(miniatureId, tokenId, { silent: true });
    }
  }

  // ---------------------------------------------------------------- bindings

  bind(miniatureId, tokenId, { silent = false } = {}) {
    requireId(miniatureId, 'miniatureId');
    requireId(tokenId, 'tokenId');
    const owner = this.miniatureIdByTokenId.get(tokenId);
    if (owner && owner !== miniatureId) {
      throw new MellonError('TOKEN_ALREADY_BOUND', `token ${tokenId} is bound to ${owner}`);
    }
    let mini = this.miniatures.get(miniatureId);
    if (!mini) {
      mini = { id: miniatureId, tokenId: null, physical: { state: 'UNKNOWN' }, pending: null };
      this.miniatures.set(miniatureId, mini);
    }
    if (mini.tokenId && mini.tokenId !== tokenId) {
      this.miniatureIdByTokenId.delete(mini.tokenId);
    }
    mini.tokenId = tokenId;
    mini.pending = null;
    this.miniatureIdByTokenId.set(tokenId, miniatureId);
    if (!silent) this.emit('BOUND', mini);
    return this.describe(mini);
  }

  unbind(miniatureId) {
    const mini = this.requireMiniature(miniatureId);
    this.miniatureIdByTokenId.delete(mini.tokenId);
    this.miniatures.delete(miniatureId);
    this.onEvent({ type: 'UNBOUND', miniatureId, tokenId: mini.tokenId });
  }

  getBindings() {
    const out = {};
    for (const mini of this.miniatures.values()) out[mini.id] = mini.tokenId;
    return out;
  }

  // ------------------------------------------------------- physical (table)

  place(miniatureId, gridX, gridY) {
    const mini = this.requireMiniature(miniatureId);
    requireInteger(gridX, 'gridX');
    requireInteger(gridY, 'gridY');

    const p = mini.physical;
    if (p.state === 'ON_TABLE' && p.gridX === gridX && p.gridY === gridY) {
      return { changed: false, miniature: this.describe(mini) };
    }

    mini.physical = { state: 'ON_TABLE', gridX, gridY };
    mini.pending = null;
    this.pushToRoll20(mini);
    this.emit('PHYSICAL_PLACED', mini);
    return { changed: true, miniature: this.describe(mini) };
  }

  lift(miniatureId) {
    const mini = this.requireMiniature(miniatureId);
    if (mini.physical.state === 'LIFTED') {
      return { changed: false, miniature: this.describe(mini) };
    }
    mini.physical = { state: 'LIFTED' };
    mini.pending = null;
    this.emit('PHYSICAL_LIFTED', mini);
    return { changed: true, miniature: this.describe(mini) };
  }

  // ------------------------------------------------------------ Roll20 side

  setPage({ pageId, effectiveCellSize, name }) {
    requireId(pageId, 'pageId');
    if (!Number.isFinite(effectiveCellSize) || effectiveCellSize <= 0) {
      throw new MellonError('INVALID_CELL_SIZE', 'effectiveCellSize must be positive');
    }
    const changed = !this.page ||
      this.page.pageId !== pageId ||
      this.page.effectiveCellSize !== effectiveCellSize;
    this.page = { pageId, effectiveCellSize, name: typeof name === 'string' ? name : null };
    if (changed) {
      this.onEvent({ type: 'PAGE', page: { ...this.page } });
      for (const mini of this.miniatures.values()) this.emit('STATUS', mini);
    }
  }

  // Full snapshot of the tokens the bridge can see. Sent on every (re)connect,
  // so a restart of either side converges without manual intervention.
  syncTokens(tokens) {
    this.tokens.clear();
    for (const token of tokens) {
      requireToken(token);
      this.tokens.set(token.id, { ...token });
    }
    for (const mini of this.miniatures.values()) {
      if (mini.pending && mini.pending.undelivered) this.pushToRoll20(mini);
      this.emit('STATUS', mini);
    }
  }

  tokenChanged(token, { origin = 'roll20', commandId = null } = {}) {
    requireToken(token);
    const known = this.tokens.has(token.id);
    this.tokens.set(token.id, { ...token });
    const miniatureId = this.miniatureIdByTokenId.get(token.id);
    if (!miniatureId) return 'unbound';
    const mini = this.miniatures.get(miniatureId);

    // A token we had not seen is appearing (page still loading, page switch,
    // undo of a deletion), not being moved: never a REMOTE_MOVE.
    if (!known && origin !== 'local-command') {
      this.emit('STATUS', mini);
      return 'appeared';
    }

    this.expireCommands();
    if (origin === 'local-command' && commandId) {
      if (mini.pending && mini.pending.commandId === commandId) {
        mini.pending = null;
        this.issuedCommands.delete(commandId);
        this.emit('CONFIRMED', mini, { commandId });
        return 'confirmed';
      }
      if (this.issuedCommands.has(commandId)) {
        // Echo of a command superseded by a newer placement: ours, not remote.
        this.issuedCommands.delete(commandId);
        return 'superseded-echo';
      }
      // Unknown/expired local echo is never reclassified as remote.
      this.emit('STATUS', mini);
      return 'unmatched-echo';
    }

    // Roll20 wins: drop any expectation, keep physical truth, signal.
    mini.pending = null;
    this.emit('REMOTE_MOVE', mini, { tokenName: token.name || '' });
    return 'remote';
  }

  tokenRemoved(tokenId) {
    this.tokens.delete(tokenId);
    const miniatureId = this.miniatureIdByTokenId.get(tokenId);
    if (!miniatureId) return;
    const mini = this.miniatures.get(miniatureId);
    mini.pending = null;
    this.emit('STATUS', mini);
  }

  bridgeDisconnected() {
    for (const mini of this.miniatures.values()) {
      if (mini.pending && !mini.pending.undelivered) {
        mini.pending.undelivered = true;
        this.emit('STATUS', mini);
      }
    }
  }

  // Periodic housekeeping: commands that never confirm stop being PENDING.
  tick() {
    const now = this.now();
    for (const mini of this.miniatures.values()) {
      if (mini.pending && !mini.pending.undelivered && mini.pending.expiresAt < now) {
        const { commandId } = mini.pending;
        mini.pending = null;
        this.emit('COMMAND_TIMEOUT', mini, { commandId });
      }
    }
    this.expireCommands();
  }

  // ----------------------------------------------------------------- queries

  getState() {
    return {
      page: this.page ? { ...this.page } : null,
      miniatures: [...this.miniatures.values()].map((m) => this.describe(m)),
      tokens: [...this.tokens.values()].map((t) => ({
        ...t,
        boundTo: this.miniatureIdByTokenId.get(t.id) || null,
      })),
    };
  }

  describe(mini) {
    const token = this.tokens.get(mini.tokenId) || null;
    const roll20 = this.classifyToken(token);
    return {
      id: mini.id,
      tokenId: mini.tokenId,
      tokenName: token ? token.name : null,
      physical: { ...mini.physical },
      roll20,
      pendingCommandId: mini.pending ? mini.pending.commandId || null : null,
      ...this.syncStatus(mini, token, roll20),
    };
  }

  // ---------------------------------------------------------------- internal

  classifyToken(token) {
    if (!token || !this.page) return null;
    if (token.pageId && token.pageId !== this.page.pageId) {
      return { status: REASON.OTHER_PAGE, pageId: token.pageId };
    }
    return fromRoll20Geometry(token, this.page.effectiveCellSize);
  }

  syncStatus(mini, token, roll20) {
    if (!this.page) return { sync: SYNC.UNKNOWN, reason: REASON.NO_PAGE };
    if (!token) return { sync: SYNC.TOKEN_MISSING, reason: null };
    if (roll20.status === REASON.OTHER_PAGE) {
      return { sync: SYNC.OUT_OF_SYNC, reason: REASON.OTHER_PAGE };
    }
    if (roll20.status === GRID_STATUS.INVALID_FOOTPRINT) {
      return { sync: SYNC.OUT_OF_SYNC, reason: REASON.INVALID_FOOTPRINT };
    }
    if (mini.pending) return { sync: SYNC.PENDING, reason: null };
    if (mini.physical.state === 'LIFTED') return { sync: SYNC.LIFTED, reason: null };
    if (mini.physical.state !== 'ON_TABLE') return { sync: SYNC.UNKNOWN, reason: null };
    if (roll20.status === GRID_STATUS.OFF_GRID) {
      return { sync: SYNC.OUT_OF_SYNC, reason: REASON.OFF_GRID };
    }
    if (roll20.gridX === mini.physical.gridX && roll20.gridY === mini.physical.gridY) {
      return { sync: SYNC.SYNCED, reason: null };
    }
    return { sync: SYNC.OUT_OF_SYNC, reason: REASON.ROLL20_DIFFERS };
  }

  pushToRoll20(mini) {
    const token = this.tokens.get(mini.tokenId);
    const roll20 = this.classifyToken(token);
    if (!roll20 || (roll20.status !== GRID_STATUS.CANONICAL && roll20.status !== GRID_STATUS.OFF_GRID)) {
      mini.pending = null; // cannot move safely; status explains why
      return;
    }
    const { gridX, gridY } = mini.physical;
    if (roll20.status === GRID_STATUS.CANONICAL && roll20.gridX === gridX && roll20.gridY === gridY) {
      mini.pending = null; // already there; nothing to send (no echo would come)
      return;
    }
    const geometry = toRoll20Geometry({
      gridX,
      gridY,
      footprintWidth: roll20.footprintWidth,
      footprintHeight: roll20.footprintHeight,
    }, this.page.effectiveCellSize);

    const commandId = this.createCommandId();
    const recipients = this.send({
      type: 'MOVE_TOKEN',
      commandId,
      tokenId: mini.tokenId,
      left: geometry.left,
      top: geometry.top,
    });
    const expiresAt = this.now() + this.confirmTimeoutMs;
    this.issuedCommands.set(commandId, { miniatureId: mini.id, expiresAt: this.now() + 2 * this.confirmTimeoutMs });
    mini.pending = { commandId, gridX, gridY, expiresAt, undelivered: recipients === 0 };
    this.emit('COMMAND_SENT', mini, { commandId, delivered: recipients > 0 });
  }

  expireCommands() {
    const now = this.now();
    for (const [id, cmd] of this.issuedCommands) {
      if (cmd.expiresAt < now) this.issuedCommands.delete(id);
    }
  }

  requireMiniature(miniatureId) {
    const mini = this.miniatures.get(miniatureId);
    if (!mini) throw new MellonError('MINIATURE_NOT_BOUND', `miniature ${miniatureId} is not bound`);
    return mini;
  }

  emit(type, mini, extra = {}) {
    this.onEvent({ type, ...extra, miniature: this.describe(mini) });
  }
}

function requireId(value, name) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new MellonError('INVALID_IDENTIFIER', `${name} must be a non-empty string`);
  }
}

function requireInteger(value, name) {
  if (!Number.isInteger(value)) {
    throw new MellonError('INVALID_CELL', `${name} must be an integer`);
  }
}

function requireToken(token) {
  if (!token || typeof token.id !== 'string' || token.id.length === 0) {
    throw new MellonError('INVALID_TOKEN', 'token.id is required');
  }
  for (const key of ['left', 'top', 'width', 'height']) {
    if (!Number.isFinite(token[key])) {
      throw new MellonError('INVALID_TOKEN', `token.${key} must be finite`);
    }
  }
}

module.exports = { MellonEngine, MellonError, REASON, SYNC };
