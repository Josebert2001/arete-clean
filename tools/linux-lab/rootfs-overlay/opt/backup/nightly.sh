#!/bin/sh
# Run by root every night. Anyone can edit this file.
tar -czf /opt/backup/home.tgz /home 2>/dev/null
