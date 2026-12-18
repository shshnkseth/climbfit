/**
 * Bottom Collapsible Panel — Device Monitor (Virtual ESP Simulator & Hardware Debugger)
 * Views: Command Log | Telemetry Log | LED State Monitor | Controller Status | Error Log | Fault Injection | Replay & Perf
 */

import { createProtocolCommand, rgbToHex } from '../engine/protocol.js?v=1';
import { downloadTextFile } from '../engine/exporters.js?v=1';

const MONITOR_TABS = [
  { id: 'commands', label: 'Commands (TX)' },
  { id: 'telemetry', label: 'Telemetry (RX)' },
  { id: 'leds', label: 'LED Buffer' },
  { id: 'controller', label: 'Controller' },
  { id: 'errors', label: 'Errors' },
  { id: 'faults', label: 'Fault Injection' },
  { id: 'replay', label: 'Replay & Perf' }
];

export function renderDeviceMonitor(container, state, actions, transport) {
  if (!state.monitorOpen) {
    container.hidden = true;
    container.innerHTML = '';
    return;
  }
  container.hidden = false;

  const activeTab = state.monitorTab || 'commands';
  const vSnap = transport.virtualEsp.getStatusSnapshot();
  const perf = transport.getPerformanceMetrics();
  const selectedPacket =
    transport.logs.find((l) => l.seq === state.selectedPacketSeq) || transport.logs[0] || null;

  let tabBody = '';
  if (activeTab === 'commands' || activeTab === 'telemetry' || activeTab === 'errors') {
    const filtered = transport.logs.filter((l) => {
      if (activeTab === 'commands') return l.dir === 'TX';
      if (activeTab === 'telemetry') return l.dir === 'RX';
      return l.status === 'error' || l.status === 'dropped' || l.status === 'timeout' || l.status === 'offline';
    });

    tabBody = `
      <div class="mon-split">
        <div class="mon-log-list">
          <table class="mon-table">
            <thead>
              <tr><th>Time</th><th>Dir</th><th>Type</th><th>Cmd ID</th><th>LED</th><th>Status</th><th>ms</th></tr>
            </thead>
            <tbody>
              ${
                filtered.length
                  ? filtered
                      .slice(0, 80)
                      .map(
                        (l) => `
                          <tr class="${selectedPacket?.seq === l.seq ? 'is-selected' : ''} ${
                          l.status === 'error' || l.status === 'dropped' ? 'is-err' : ''
                        }" data-pkt-seq="${l.seq}">
                            <td class="mono">${l.timestamp.slice(11, 19)}</td>
                            <td class="mono">${l.dir}</td>
                            <td class="mono">${l.type}</td>
                            <td class="mono">${l.command_id || '-'}</td>
                            <td class="mono">${l.led_address ?? '-'}</td>
                            <td class="mono">${l.status}</td>
                            <td class="mono">${l.processing_ms ?? '-'}</td>
                          </tr>
                        `
                      )
                      .join('')
                  : `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:16px;">No ${activeTab} events yet</td></tr>`
              }
            </tbody>
          </table>
        </div>
        <div class="mon-pkt-detail">
          <div class="mon-pkt-head">
            <span>Packet Inspector</span>
            ${selectedPacket ? `<span class="mono">${selectedPacket.dir} · ${selectedPacket.type}</span>` : ''}
          </div>
          <pre class="mon-json mono">${
            selectedPacket ? JSON.stringify(selectedPacket.payload, null, 2).replace(/</g, '&lt;') : 'Select any log row to inspect JSON & raw payload.'
          }</pre>
        </div>
      </div>
    `;
  } else if (activeTab === 'leds') {
    const entries = Array.from(transport.getLedBuffer().values()).slice(0, 140);
    tabBody = `
      <div class="mon-led-grid">
        ${entries
          .map((cell) => {
            const hex = rgbToHex(cell.r, cell.g, cell.b);
            return `
              <div class="mon-led-cell" title="Hold #${cell.hold_id} · LED ${cell.led_address} · RGB(${cell.r},${cell.g},${cell.b}) @ ${cell.brightness}%">
                <span class="mon-led-dot" style="background:${hex};opacity:${Math.max(0.2, (cell.brightness ?? 0) / 100)};"></span>
                <span class="mono">#${cell.led_address}</span>
                <span class="mono" style="color:var(--text-muted);">${cell.brightness}%</span>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  } else if (activeTab === 'controller') {
    const isSim = transport.mode === 'simulation';
    tabBody = `
      <div class="mon-cards-row">
        <div class="mon-card">
          <div class="cfg-title">Mode &amp; Identity</div>
          <div class="spec-list">
            <div class="spec-row"><span>Environment</span><span>${isSim ? 'SIMULATION (Virtual)' : 'HARDWARE (Physical)'}</span></div>
            <div class="spec-row"><span>Controller ID</span><span>${isSim ? vSnap.controllerId : 'physical_esp'}</span></div>
            <div class="spec-row"><span>Firmware</span><span>${isSim ? vSnap.firmwareVersion : 'Physical Target'}</span></div>
            <div class="spec-row"><span>State</span><span>${isSim ? vSnap.state : transport.hardwareConnected ? 'CONNECTED' : 'OFFLINE'}</span></div>
            <div class="spec-row"><span>Uptime</span><span>${vSnap.uptimeSec}s</span></div>
          </div>
        </div>
        <div class="mon-card">
          <div class="cfg-title">LED Matrix &amp; Counters</div>
          <div class="spec-list">
            <div class="spec-row"><span>Data Pin / Chipset</span><span>GPIO ${vSnap.dataPin} · ${vSnap.chipset}</span></div>
            <div class="spec-row"><span>Total / Active LEDs</span><span>${vSnap.ledCount} / ${vSnap.activeLedCount}</span></div>
            <div class="spec-row"><span>Commands / Errors</span><span>${vSnap.commandCount} / ${vSnap.errorCount}</span></div>
            <div class="spec-row"><span>Last Cmd</span><span>${vSnap.lastCommand?.type || '-'}</span></div>
            <div class="spec-row"><span>Last Telemetry</span><span>${vSnap.lastTelemetry?.status || '-'}</span></div>
          </div>
        </div>
        <div class="mon-card" style="display:flex;flex-direction:column;gap:6px;">
          <div class="cfg-title">Controller Actions</div>
          <button type="button" class="btn btn--ghost btn--xs" id="mon-heartbeat">Send Heartbeat</button>
          <button type="button" class="btn btn--ghost btn--xs" id="mon-clear-grid">Clear Grid (cmd)</button>
          <button type="button" class="btn btn--ghost btn--xs" id="mon-reset-esp">Reset Virtual ESP</button>
        </div>
      </div>
    `;
  } else if (activeTab === 'faults') {
    const f = transport.virtualEsp.faults;
    const isSim = transport.mode === 'simulation';
    tabBody = `
      <div class="mon-cards-row">
        <div class="mon-card">
          <div class="cfg-title">Communication Conditions ${isSim ? '' : '(Sim Mode Only)'}</div>
          <div class="field">
            <label>Artificial Latency (${f.latencyMs} ms)</label>
            <input id="flt-latency" type="range" class="range-slider" min="0" max="500" step="25" value="${f.latencyMs}" ${isSim ? '' : 'disabled'} />
          </div>
          <div class="field">
            <label>Packet Loss (${f.packetLossPct}%)</label>
            <input id="flt-loss" type="range" class="range-slider" min="0" max="50" step="5" value="${f.packetLossPct}" ${isSim ? '' : 'disabled'} />
          </div>
        </div>
        <div class="mon-card" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;align-content:start;">
          <button type="button" class="btn btn--xs ${f.disconnected ? 'btn--primary' : 'btn--ghost'}" id="flt-disconnect">${
            f.disconnected ? 'Reconnect ESP' : 'Disconnect ESP'
          }</button>
          <button type="button" class="btn btn--ghost btn--xs" id="flt-drop-next">Drop Next Cmd</button>
          <button type="button" class="btn btn--ghost btn--xs" id="flt-bad-payload">Invalid Payload</button>
          <button type="button" class="btn btn--ghost btn--xs" id="flt-timeout">Telemetry Timeout</button>
          <button type="button" class="btn btn--ghost btn--xs" id="flt-bad-addr">Invalid LED Addr</button>
          <button type="button" class="btn btn--ghost btn--xs" id="flt-dup-id">Duplicate Cmd ID</button>
        </div>
      </div>
    `;
  } else {
    const mismatches = transport.virtualEsp.diffExpectedVsActual();
    tabBody = `
      <div class="mon-cards-row">
        <div class="mon-card" style="display:flex;flex-direction:column;gap:6px;">
          <div class="cfg-title">Session Record &amp; Deterministic Replay</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" id="rep-rec" class="btn btn--xs ${transport.recording ? 'btn--primary' : 'btn--ghost'}">${
              transport.recording ? 'Stop Recording' : 'Record Session'
            }</button>
            <button type="button" id="rep-play" class="btn btn--ghost btn--xs" ${transport.recordedSession.length ? '' : 'disabled'}>Replay (${
              transport.recordedSession.filter((r) => r.dir === 'TX').length
            } TX)</button>
            <button type="button" id="rep-exp-json" class="btn btn--ghost btn--xs">Logs JSON</button>
            <button type="button" id="rep-exp-csv" class="btn btn--ghost btn--xs">Logs CSV</button>
          </div>
          <div class="insp-sub mono">Expected vs Actual LED mismatches: ${mismatches.length}</div>
        </div>
        <div class="mon-card">
          <div class="cfg-title">Performance Timing (Distinct Metrics)</div>
          <div class="spec-list">
            <div class="spec-row"><span>Browser SVG Render</span><span>${perf.browserRenderMs} ms</span></div>
            <div class="spec-row"><span>Sim Latency / Cmds/s</span><span>${perf.simLatencyMs} ms · ${perf.cmdsPerSec}/s (${perf.throughputKbps} kbps)</span></div>
            <div class="spec-row"><span>Expected HW Refresh</span><span>${perf.expectedHwRefreshHz} Hz (${perf.expectedHwFrameBudgetMs} ms frame)</span></div>
            <div class="spec-row"><span>Queue / Missed Updates</span><span>${perf.queueSize} / ${perf.missedUpdates}</span></div>
          </div>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="monitor-header">
      <div class="monitor-tabs">
        ${MONITOR_TABS.map(
          (t) => `<button type="button" class="mon-tab ${activeTab === t.id ? 'is-active' : ''}" data-mon-tab="${t.id}">${t.label}</button>`
        ).join('')}
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        <button type="button" id="mon-clear-logs" class="btn btn--ghost btn--xs">Clear Logs</button>
        <button type="button" id="mon-close" class="btn btn--ghost btn--xs" title="Collapse Device Monitor">×</button>
      </div>
    </div>
    <div class="monitor-body">${tabBody}</div>
  `;

  container.querySelectorAll('[data-mon-tab]').forEach((b) => {
    b.addEventListener('click', () => actions.setMonitorTab(b.dataset.monTab));
  });
  container.querySelector('#mon-close')?.addEventListener('click', () => actions.toggleMonitor(false));
  container.querySelector('#mon-clear-logs')?.addEventListener('click', () => transport.clearLogs());

  container.querySelectorAll('[data-pkt-seq]').forEach((tr) => {
    tr.addEventListener('click', () => actions.selectPacket(Number(tr.dataset.pktSeq)));
  });

  // Controller actions
  container.querySelector('#mon-heartbeat')?.addEventListener('click', () => transport.sendHeartbeat());
  container.querySelector('#mon-clear-grid')?.addEventListener('click', () => transport.sendCommand(createProtocolCommand('clear_grid', {})));
  container.querySelector('#mon-reset-esp')?.addEventListener('click', () => transport.syncLayoutToController(state.activeLayout, state.hardware));

  // Fault injection actions
  container.querySelector('#flt-latency')?.addEventListener('change', (e) => {
    transport.virtualEsp.setFaults({ latencyMs: Number(e.target.value) });
    renderDeviceMonitor(container, state, actions, transport);
  });
  container.querySelector('#flt-loss')?.addEventListener('change', (e) => {
    transport.virtualEsp.setFaults({ packetLossPct: Number(e.target.value) });
    renderDeviceMonitor(container, state, actions, transport);
  });
  container.querySelector('#flt-disconnect')?.addEventListener('click', () => {
    transport.virtualEsp.setFaults({ disconnected: !transport.virtualEsp.faults.disconnected });
    renderDeviceMonitor(container, state, actions, transport);
  });
  container.querySelector('#flt-drop-next')?.addEventListener('click', () => {
    transport.virtualEsp.setFaults({ dropNextCommand: true });
    transport.sendHeartbeat();
  });
  container.querySelector('#flt-bad-payload')?.addEventListener('click', () => {
    transport.virtualEsp.setFaults({ corruptNextPayload: true });
    transport.sendHeartbeat();
  });
  container.querySelector('#flt-timeout')?.addEventListener('click', () => {
    transport.virtualEsp.setFaults({ timeoutTelemetry: true });
    transport.sendHeartbeat();
  });
  container.querySelector('#flt-bad-addr')?.addEventListener('click', () => {
    transport.sendCommand(
      createProtocolCommand('led_update', { led_address: 99999, color: { r: 255, g: 0, b: 0 }, brightness: 80 })
    );
  });
  container.querySelector('#flt-dup-id')?.addEventListener('click', async () => {
    const fixedCmd = createProtocolCommand('heartbeat', {}, { command_id: 'cmd_dup_test' });
    await transport.sendCommand(fixedCmd);
    await transport.sendCommand({ ...fixedCmd });
  });

  // Replay & Export Logs
  container.querySelector('#rep-rec')?.addEventListener('click', () => {
    if (transport.recording) transport.stopRecording();
    else transport.startRecording();
  });
  container.querySelector('#rep-play')?.addEventListener('click', () => transport.replaySession());
  container.querySelector('#rep-exp-json')?.addEventListener('click', () =>
    downloadTextFile(transport.exportLogsJson(), `${state.docTitle || 'intractive-studio'}-monitor-logs.json`, 'application/json')
  );
  container.querySelector('#rep-exp-csv')?.addEventListener('click', () =>
    downloadTextFile(transport.exportLogsCsv(), `${state.docTitle || 'intractive-studio'}-monitor-logs.csv`, 'text/csv;charset=utf-8')
  );
}
