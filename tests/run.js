// SPDX-License-Identifier: GPL-3.0-or-later
// Part of Tare Topbar. Copyright (C) 2026 Miguel Mariz.

import System from 'system';

import { runAll } from './lib/assert.js';

import './Modules.test.js';
import './Pacer.test.js';
import './PanelStyle.test.js';
import './Schemas.test.js';
import './Vendored.test.js';


System.exit(await runAll({ verbose: System.programArgs.includes('--verbose') }) > 0 ? 1 : 0);
