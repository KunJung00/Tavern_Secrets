// Menu and lobby for playing over the internet.
import { Net, defaultServer } from '../net/Net.js';
import { showScreen } from './Screens.js';

const $ = id => document.getElementById(id);

export function setupOnline(game) {
  let ready = false, lobby = null;
  const status = text => { $('net-status').textContent = text; $('lobby-status').textContent = text; };
  const net = new Net(msg => {
    if (msg.t === 'lobby') {
      lobby = msg;
      // After a round, stay on the results until the player asks for the lobby.
      if (game.state?.phase !== 'over') { if (game.state) game.quit(); showScreen('lobby'); }
      draw();
    } else if (msg.t === 'state') {
      if (!game.online || !game.state || game.state.phase === 'over') {
        if (msg.state.phase !== 'over') { ready = false; game.joinOnline(net, msg.state, msg.you); }
      } else game.receive(msg.state, msg.you);
    } else if (msg.t === 'error') {
      status(msg.text);
      if (msg.gone) { game.quit(); status(msg.text); }
    }
  }, status);

  function draw() {
    $('lobby-code').textContent = lobby.code;
    $('roster').replaceChildren(...lobby.players.map(p => {
      const li = document.createElement('li');
      li.textContent = `${p.name}${p.you ? ' (you)' : ''} — ${p.host ? 'host' : p.ready ? 'ready' : 'not ready'}${p.connected ? '' : ' (disconnected)'}`;
      return li;
    }));
    for (const [id, value] of [['room-minutes', lobby.options.minutes], ['room-bots', lobby.options.bots]]) { $(id).value = String(value); $(id).disabled = !lobby.isHost; }
    $('begin').hidden = !lobby.isHost;
    $('ready').hidden = lobby.isHost;
    ready = !!lobby.players.find(p => p.you)?.ready;
    $('ready').textContent = ready ? 'Not ready' : 'Ready';
  }

  $('server').value = defaultServer();
  $('server-row').hidden = !!defaultServer();
  const enter = hello => {
    const server = $('server').value.trim();
    if (!server) return status('Enter the server address first.');
    status('Connecting…');
    net.seat = null;
    net.connect(server, { ...hello, name: $('name').value });
    document.activeElement?.blur();
  };
  $('create').onclick = () => enter({ t: 'create' });
  $('join').onclick = () => enter({ t: 'join', code: $('code').value.trim() });
  $('ready').onclick = () => net.send({ t: 'ready', ready: !ready });
  $('begin').onclick = () => net.send({ t: 'start' });
  const options = () => net.send({ t: 'options', minutes: Number($('room-minutes').value), bots: Number($('room-bots').value) });
  $('room-minutes').onchange = $('room-bots').onchange = options;
  const leave = () => { if (net.seat) net.leave(); else net.close(); lobby = null; status(''); };
  $('leave').onclick = () => { leave(); game.quit(); };

  // A reload in the middle of a game returns to the same seat.
  const seat = net.savedSeat;
  if (seat && defaultServer()) net.connect(seat.server, { t: 'rejoin', ...seat });

  return { leave, toLobby() { if (!lobby) return game.quit(); game.quit(); showScreen('lobby'); draw(); } };
}
