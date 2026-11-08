import os, sys
os.chdir('/home/z/my-project/.next/standalone')
if os.fork() > 0:
    sys.exit(0)
os.setsid()
if os.fork() > 0:
    sys.exit(0)
os.close(0); os.close(1); os.close(2)
os.open('/dev/null', os.O_RDONLY)
fd = os.open('/home/z/my-project/app-server.log', os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o644)
os.dup2(fd, 1); os.dup2(fd, 2)
env = dict(os.environ, NODE_ENV='production', PORT='3000', HOSTNAME='0.0.0.0')
os.execve('/usr/local/bin/bun', ['bun', 'server.js'], env)
