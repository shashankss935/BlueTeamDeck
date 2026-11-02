#!/usr/bin/env python3
"""Proper double-fork daemonizer — escapes the tool-shell process tree."""
import os, sys

def daemonize_and_exec(cmd, logfile):
    if os.fork() > 0:
        os._exit(0)  # parent of first fork exits
    os.setsid()      # new session
    if os.fork() > 0:
        os._exit(0)  # first child exits -> grandchild reparented to init
    os.chdir("/home/z/my-project")
    fd = os.open(logfile, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o644)
    os.dup2(fd, 1)
    os.dup2(fd, 2)
    devnull = os.open(os.devnull, os.O_RDONLY)
    os.dup2(devnull, 0)
    os.execvp(cmd[0], cmd)

if __name__ == "__main__":
    daemonize_and_exec(sys.argv[1:], "/tmp/daemon-app.log")
