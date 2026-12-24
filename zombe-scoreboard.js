(() => {
  const list = document.querySelector('#scoreboard-list');
  const status = document.querySelector('#scoreboard-status');
  let signedIn = false;
  async function loadScores() {
    try {
      const response = await fetch('/api/scoreboard', {cache:'no-store'});
      if (!response.ok) throw new Error('Could not load scores');
      const {scores} = await response.json();
      list.replaceChildren();
      if (!scores.length) {
        const item = document.createElement('li'); item.className = 'scoreboard-empty'; item.textContent = 'No scores yet. Be the first to play!'; list.append(item);
        return;
      }
      scores.forEach(({name,wave}) => {
        const item = document.createElement('li');
        const player = document.createElement('span'); player.className = 'scoreboard-player'; player.textContent = name;
        const result = document.createElement('strong'); result.textContent = `Wave ${wave}`;
        item.append(player,result); list.append(item);
      });
    } catch { list.replaceChildren(); const item=document.createElement('li'); item.className='scoreboard-empty'; item.textContent='Could not load scores. Please try again later.'; list.append(item); }
  }
  const ready = fetch('/api/account', {cache:'no-store'}).then(response => {
    if (!response.ok) throw new Error('Could not check account');
    return response.json();
  }).then(account => {
    signedIn = !!account.signedIn;
    status.textContent = signedIn ? `Playing as ${account.username}. Your best wave will be saved.` : 'Sign in from the arcade to save your score.';
  }).catch(() => { status.textContent = 'Could not check sign-in. Scores may not save.'; });
  window.ZombeScoreboard = {
    async record(wave) {
      await ready;
      if (!signedIn) return;
      try {
        const response = await fetch('/api/account', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'zombe-score',wave})});
        if (!response.ok) throw new Error('Could not save score');
        await loadScores();
      } catch { status.textContent = 'Could not save your score. Please try again.'; }
    },
  };
  loadScores();
})();
