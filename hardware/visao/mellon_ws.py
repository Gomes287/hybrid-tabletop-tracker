"""Cliente WebSocket mínimo para o Mellon local (sem instalar nada)."""
import base64
import json
import os
import socket
import struct
import threading
import time


class Mellon:
    def __init__(self, host="127.0.0.1", porta=8765):
        self.endereco = (host, porta)
        self.estado = None
        self.erro = None           # (hora, texto) do último ERROR
        self.sock = None
        self.trava = threading.Lock()
        threading.Thread(target=self._rodar, daemon=True).start()

    @property
    def conectado(self):
        return self.sock is not None and self.estado is not None

    def enviar(self, msg):
        """True se a mensagem saiu."""
        try:
            self._quadro(1, json.dumps(msg).encode())
            return True
        except (OSError, AttributeError):
            return False

    def _quadro(self, op, dados):
        n = len(dados)
        cab = bytes([0x80 | op]) + (
            bytes([0x80 | n]) if n < 126 else
            bytes([0x80 | 126]) + struct.pack(">H", n))
        m = os.urandom(4)
        with self.trava:
            self.sock.sendall(
                cab + m + bytes(b ^ m[i % 4] for i, b in enumerate(dados)))

    def _rodar(self):
        while True:
            try:
                self._sessao()
            except (OSError, ValueError, EOFError):
                pass
            self.sock = self.estado = None
            time.sleep(1)

    def _sessao(self):
        s = socket.create_connection(self.endereco, timeout=5)
        with s:
            chave = base64.b64encode(os.urandom(16)).decode()
            s.sendall((f"GET /ui HTTP/1.1\r\nHost: {self.endereco[0]}:"
                       f"{self.endereco[1]}\r\nUpgrade: websocket\r\n"
                       f"Connection: Upgrade\r\nSec-WebSocket-Key: {chave}\r\n"
                       "Sec-WebSocket-Version: 13\r\n\r\n").encode())
            f = s.makefile("rb")
            if b" 101 " not in f.readline():
                raise OSError("recusado")
            while f.readline().strip():
                pass
            s.settimeout(None)
            self.sock = s

            def ler(n):
                d = f.read(n)
                if len(d) < n:
                    raise EOFError
                return d

            partes = b""
            while True:
                a, b = ler(2)
                n = b & 127
                if n == 126:
                    n = struct.unpack(">H", ler(2))[0]
                elif n == 127:
                    n = struct.unpack(">Q", ler(8))[0]
                dados, op = ler(n), a & 15
                if op == 8:
                    return
                if op == 9:
                    self._quadro(10, dados)
                elif op in (0, 1):
                    partes += dados
                    if a & 128:
                        msg, partes = json.loads(partes), b""
                        if msg.get("type") == "STATE":
                            self.estado = msg
                        elif msg.get("type") == "ERROR":
                            self.erro = (time.time(), msg.get("message", ""))
