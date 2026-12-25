// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

// Paces a job that is asked for in bursts, such as reading the screen while a window is
// dragged. No shell here: the tests load this file, with a timer of their own.
//
//   The first request runs the job at once.
//   More requests while the timer runs make the job run once, when the interval ends.
//   After the requests stop the job runs one last time, an interval later: by then what
//   was moving (a window that was opening, the bar sliding in) has come to rest.
//
// timers is { startTimer(milliseconds, callback), stopTimer(id) }. Like GLib's, the timer
// runs again as long as its callback returns true.
export class Pacer {
    constructor(job, interval, timers) {
        this._job = job;
        this._interval = interval;
        this._timers = timers;
        this._timerId = null;
        this._askedAgain = false;
        this._ranLast = false;
    }

    request() {
        if (this._timerId !== null) {
            this._askedAgain = true;
            return;
        }
        this._askedAgain = false;
        this._ranLast = false;
        this._timerId = this._timers.startTimer(this._interval, () => this._onInterval());
        this._job();
    }

    stop() {
        if (this._timerId !== null) this._timers.stopTimer(this._timerId);
        this._timerId = null;
        this._askedAgain = false;
    }

    _onInterval() {
        if (this._askedAgain) {
            this._askedAgain = false;
            this._ranLast = false;
            this._job();
            return true;
        }
        if (!this._ranLast) {
            this._ranLast = true;
            this._job();
            return true;
        }
        this._timerId = null;
        return false;
    }
}
