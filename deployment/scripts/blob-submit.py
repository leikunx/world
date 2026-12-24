"""Relay one bounded SSH stdio exchange to the matching local worker. No TCP listener."""
import os
from pathlib import Path
import re
import select
import socket
import sys
import time


def forward(stream, src, dest):
    # Don't pass the SSH session's environment, descriptors or command line
    # to the service. Only framed, non-executable metadata crosses the socket.
    left_in, left_out = 4096, 4096
    until = time.monotonic() + 55
    readers = [src, stream]
    while True:
        pending = select.select(readers, [], [], max(0, until - time.monotonic()))[0]
        if not pending:
            raise TimeoutError("Worker deadline")
        if src in pending:
            data = os.read(src, left_in + 1)
            left_in -= len(data)
            if left_in < 0:
                raise ValueError("Oversized request")
            if data:
                stream.sendall(data)
            else:
                stream.shutdown(socket.SHUT_WR)
                readers.remove(src)
        if stream in pending:
            data = stream.recv(left_out + 1)
            if not data:
                return
            left_out -= len(data)
            if left_out < 0 or os.write(dest, data) != len(data):
                raise ValueError("Invalid or short response")


if __name__ == "__main__":
    version = Path(__file__).resolve().parent.name
    if os.geteuid() != 0 or not re.fullmatch("[a-f0-9]{64}", version) or len(sys.argv) != 1:
        raise SystemExit("Use the installed SSH submission command")
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as conn:
        conn.settimeout(6)
        conn.connect(f"/run/world-blob/{version}.sock")
        forward(conn, sys.stdin.fileno(), sys.stdout.fileno())
