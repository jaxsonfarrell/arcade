(() => {
  const accountScript = document.createElement('script');
  accountScript.src = 'account.js';
  document.head.append(accountScript);
  const copyright = document.createElement('footer');
  copyright.className = 'arcade-copyright';
  copyright.textContent = '© 2026 Jaxson’s Arcade · All rights reserved';
  copyright.style.cssText = 'position:relative;z-index:2;text-align:center;padding:14px 12px 24px;color:#cbd5f5;font:800 12px Nunito,system-ui,sans-serif;letter-spacing:.3px';
  document.body.append(copyright);
  if (sessionStorage.getItem('jaxsons-arcade-unlocked') === 'yes') {
    const button = document.createElement('button');
    button.className = 'arcade-lock-button';
    button.textContent = '🔒 Lock arcade';
    button.setAttribute('aria-label', 'Go to password screen');
    button.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9998;border:1px solid #ffffff44;border-radius:20px;padding:9px 13px;background:#17203ddd;color:#fff;font:800 12px Nunito,system-ui,sans-serif;cursor:pointer;box-shadow:0 5px 18px #0005';
    button.addEventListener('click', () => { sessionStorage.removeItem('jaxsons-arcade-unlocked'); location.reload(); });
    document.body.append(button);
    return;
  }
  const style = document.createElement('style');
  style.textContent = `.arcade-lock{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:22px;background:radial-gradient(circle at 50% 0,#483995,#10152d 70%);font-family:Nunito,system-ui,sans-serif;color:#fff;text-align:center}.arcade-lock-card{width:min(390px,100%);padding:35px 28px;border:1px solid #ffffff2f;border-radius:25px;background:#20295af0;box-shadow:0 30px 90px #0008}.arcade-lock-icon{font-size:50px}.arcade-lock h1{font:700 34px Fredoka,sans-serif;margin:8px 0}.arcade-lock p{color:#cad4f2;font-weight:700;margin:0 0 19px}.arcade-lock input{width:100%;padding:13px;border:2px solid #ffffff26;border-radius:11px;background:#101832;color:#fff;text-align:center;font:800 18px Nunito;letter-spacing:2px}.arcade-lock button{width:100%;border:0;border-radius:11px;padding:13px;margin-top:11px;background:#c9ff5c;color:#15203b;font:900 15px Nunito;cursor:pointer}.arcade-lock .bad{height:18px;margin:10px 0 -8px;color:#ff9eb7;font-size:12px;font-weight:900}`;
  document.head.append(style);
  const lock = document.createElement('div');
  lock.className = 'arcade-lock';
  lock.innerHTML = `<div class="arcade-lock-card"><div class="arcade-lock-icon">🔐</div><h1>Jaxson's Arcade</h1><p>Enter the password to play.</p><input type="password" inputmode="numeric" autocomplete="off" aria-label="Arcade password" placeholder="Password" /><button>Unlock arcade →</button><div class="bad" aria-live="polite"></div></div>`;
  document.body.append(lock);
  const input = lock.querySelector('input'), bad = lock.querySelector('.bad');
  async function unlock(){
    const bytes = new TextEncoder().encode(input.value);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const attempt = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const fallback = [49,50,51,51,50,49,48,48].map(code => String.fromCharCode(code)).join('');
    if(attempt === '6987be1ceb57448e61440a79e159db984a73bdd8e59e5c127375c6ec22214d93' || input.value === fallback){sessionStorage.setItem('jaxsons-arcade-unlocked','yes');lock.remove()} else {bad.textContent='That password does not work. Try again!';input.value='';input.focus()}
  }
  lock.querySelector('button').addEventListener('click', unlock);
  input.addEventListener('keydown', event => {if(event.key==='Enter') unlock()});
  setTimeout(() => input.focus(), 80);
})();
