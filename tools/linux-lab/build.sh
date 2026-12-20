#!/bin/sh
# Builds the Areté Linux Lab image: one i386 bzImage with a busybox root
# filesystem built in, booted by v86 in the browser (src/pages/LinuxLab.jsx).
#
#   sh tools/linux-lab/build.sh
#
# Needs: git, make, gcc with 32-bit support (Ubuntu: gcc-multilib), flex,
# bison, bc. Fetches Linux and busybox sources into $WORK (default
# /tmp/arete-linux-lab) the first time. Writes public/linux-lab/arete-lab.bin.
#
# The image is committed, so this only runs when the missions or the kernel
# change. Mission files live in rootfs-overlay/; their owners and modes are
# set below, in initramfs.list, not on disk, so no root is needed to build.
set -eu

HERE=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$HERE/../.." && pwd)
WORK=${WORK:-/tmp/arete-linux-lab}
LINUX_TAG=v6.6
BUSYBOX_TAG=1_36_1
JOBS=$(nproc 2>/dev/null || echo 2)

mkdir -p "$WORK"
[ -d "$WORK/linux" ] || git clone -q --depth 1 --branch "$LINUX_TAG" https://github.com/torvalds/linux.git "$WORK/linux"
[ -d "$WORK/busybox" ] || git clone -q --depth 1 --branch "$BUSYBOX_TAG" https://github.com/mirror/busybox.git "$WORK/busybox"

# --- busybox, static, 32-bit ---------------------------------------------
cd "$WORK/busybox"
make -s defconfig >/dev/null
sed -i -e 's/# CONFIG_STATIC is not set/CONFIG_STATIC=y/' \
       -e 's/CONFIG_TC=y/# CONFIG_TC is not set/' \
       -e 's/CONFIG_FEATURE_TC_INGRESS=y/# CONFIG_FEATURE_TC_INGRESS is not set/' .config
yes "" | make -s oldconfig >/dev/null 2>&1 || true
make -s -j"$JOBS" CFLAGS=-m32 LDFLAGS=-m32 EXTRA_CFLAGS=-m32 EXTRA_LDFLAGS=-m32
BUSYBOX="$WORK/busybox/busybox"

# --- initramfs list (gen_init_cpio format) ----------------------------------
O="$HERE/rootfs-overlay"
L="$WORK/linux/initramfs.list"
{
  for d in /bin /sbin /usr /usr/bin /usr/sbin /etc /etc/init.d /proc /sys /dev /run /var /var/log /opt /home /etc/crontabs; do
    echo "dir $d 0755 0 0"
  done
  echo "dir /root 0700 0 0"
  echo "dir /tmp 1777 0 0"
  echo "dir /var/tmp 1777 0 0"
  echo "nod /dev/console 0600 0 0 c 5 1"
  echo "nod /dev/null 0666 0 0 c 1 3"
  echo "file /bin/busybox $BUSYBOX 0755 0 0"
  # One link per applet busybox was built with.
  "$BUSYBOX" --list-full | while read -r applet; do
    [ "$applet" = bin/busybox ] || echo "slink /$applet /bin/busybox 0777 0 0"
  done
  echo "file /etc/inittab $O/etc/inittab 0644 0 0"
  echo "file /etc/init.d/rcS $O/etc/init.d/rcS 0755 0 0"
  for f in hostname passwd group profile motd; do
    echo "file /etc/$f $O/etc/$f 0644 0 0"
  done
  echo "file /etc/shadow $O/etc/shadow 0600 0 0"
  # Mission 2: the backup belongs to another account but is world-readable.
  echo "dir /opt/backup 0755 1001 1001"
  echo "file /opt/backup/payroll-2026.bak $O/opt/backup/payroll-2026.bak 0644 1001 1001"
  # Missions 13, 14, 19, 20: system files the permission and process
  # missions look at. netcheck is setuid root; nightly.sh is root's but
  # world-writable; syncd is root-only, so only ps shows its token.
  echo "dir /opt/tools 0755 0 0"
  echo "file /opt/tools/netcheck $O/opt/tools/netcheck 4755 0 0"
  echo "file /opt/backup/nightly.sh $O/opt/backup/nightly.sh 0777 0 0"
  echo "dir /opt/svc 0755 0 0"
  echo "file /opt/svc/syncd $O/opt/svc/syncd 0700 0 0"
  echo "file /etc/crontabs/root $O/etc/crontabs/root 0644 0 0"
  echo "dir /var/tmp/.x 0755 0 0"
  echo "file /var/tmp/.x/beacon.sh $O/var/tmp/.x/beacon.sh 0755 0 0"
  # The student's home and missions.
  M=/home/student/missions
  echo "dir /home/student 0755 1000 1000"
  echo "dir $M 0755 1000 1000"
  echo "file $M/README $O$M/README 0644 1000 1000"
  for d in 01-hidden 03-logs 04-permissions 05-encoded 06-integrity \
           07-largest 08-haystack 09-count 10-diff 11-archive 15-web \
           22-hex 23-rot13 24-hash 25-strings; do
    echo "dir $M/$d 0755 1000 1000"
  done
  echo "file $M/01-hidden/notes.txt $O$M/01-hidden/notes.txt 0644 1000 1000"
  echo "file $M/01-hidden/.answer $O$M/01-hidden/.answer 0644 1000 1000"
  echo "file $M/03-logs/auth.log $O$M/03-logs/auth.log 0644 1000 1000"
  # Mission 4: no permissions at all until the student runs chmod.
  echo "file $M/04-permissions/run-me.sh $O$M/04-permissions/run-me.sh 0000 1000 1000"
  echo "file $M/05-encoded/message.txt $O$M/05-encoded/message.txt 0644 1000 1000"
  for f in SHA256SUMS scanner-1.2.tar logview-0.9.tar vault-3.0.tar; do
    echo "file $M/06-integrity/$f $O$M/06-integrity/$f 0644 1000 1000"
  done
  # Missions 7 onward: plain files the student owns, every one listed.
  for d in 07-largest 08-haystack 09-count 10-diff 11-archive 15-web 22-hex 23-rot13 24-hash 25-strings; do
    for f in "$O$M/$d"/*; do
      echo "file $M/$d/$(basename "$f") $f 0644 1000 1000"
    done
  done
} > "$L"

# --- kernel -----------------------------------------------------------------
cd "$WORK/linux"
make -s ARCH=i386 tinyconfig
cat "$HERE/kernel.config" >> .config
make -s ARCH=i386 olddefconfig
make -s ARCH=i386 -j"$JOBS" bzImage

mkdir -p "$REPO/public/linux-lab"
cp arch/x86/boot/bzImage "$REPO/public/linux-lab/arete-lab.bin"
ls -l "$REPO/public/linux-lab/arete-lab.bin"
