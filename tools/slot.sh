#!/bin/sh
# Runs a command when one of two places is free. Drawing without a graphics card needs every core, so never more than two at a time.
while :; do for n in 1 2; do exec 9>/tmp/drop-everything-slot-$n; if flock -n 9; then "$@"; exit $?; fi; done; sleep 2; done
