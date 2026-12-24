// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

import { Pacer } from '../src/transparency/Pacer.js';
import { test, assertEqual, assertDeepEqual } from './lib/assert.js';

// A timer the test fires by hand. Like GLib's, it runs again while its callback returns true.
function setup(interval = 300) {
    const log = [];
    const timers = new Map();
    let nextId = 1;
    const pacer = new Pacer(() => log.push('job'), interval, {
        startTimer: (ms, callback) => {
            timers.set(nextId, { ms, callback });
            return nextId++;
        },
        stopTimer: id => timers.delete(id),
    });
    const tick = () => {
        for (const [id, timer] of [...timers]) if (!timer.callback()) timers.delete(id);
    };
    return { pacer, log, timers, tick };
}

test('Pacer: the first request runs the job at once', () => {
    const { pacer, log } = setup();
    pacer.request();
    assertEqual(log.length, 1);
});

test('Pacer: requests within one interval run the job once more, when the interval ends', () => {
    const { pacer, log, tick } = setup();
    pacer.request();
    pacer.request();
    pacer.request();
    assertEqual(log.length, 1);
    tick();
    assertEqual(log.length, 2);
});

test('Pacer: after the requests stop the job runs one last time, then the timer goes', () => {
    const { pacer, log, timers, tick } = setup();
    pacer.request();
    tick();
    assertEqual(log.length, 2, 'the last run, for what settled after the request:');
    assertEqual(timers.size, 1);
    tick();
    assertEqual(log.length, 2);
    assertEqual(timers.size, 0);
});

test('Pacer: a steady stream of requests runs the job once per interval', () => {
    const { pacer, log, tick } = setup();
    for (let i = 0; i < 5; i++) {
        pacer.request();
        pacer.request();
        tick();
    }
    assertEqual(log.length, 6);
});

test('Pacer: a request after it went quiet starts over, at once', () => {
    const { pacer, log, tick } = setup();
    pacer.request();
    tick();
    tick();
    pacer.request();
    assertEqual(log.length, 3);
});

test('Pacer: the timer runs at the interval it was given', () => {
    const { pacer, timers } = setup(250);
    pacer.request();
    assertDeepEqual([...timers.values()].map(timer => timer.ms), [250]);
});

test('Pacer: stop removes the timer and forgets what was asked', () => {
    const { pacer, log, timers } = setup();
    pacer.request();
    pacer.request();
    pacer.stop();
    assertEqual(timers.size, 0);
    pacer.request();
    assertEqual(log.length, 2, 'a request after stop runs at once:');
});
