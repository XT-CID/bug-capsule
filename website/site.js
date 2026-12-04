(() => {
 const c=window.BUG_CAPSULE_CONFIG||{};
 document.querySelectorAll('[data-brand]').forEach(e=>e.textContent=c.BRAND_NAME||'Bug Capsule');
 document.querySelectorAll('[data-support]').forEach(e=>{e.textContent=c.SUPPORT_EMAIL||'support@example.com';e.href=`mailto:${c.SUPPORT_EMAIL||'support@example.com'}`});
 document.querySelectorAll('[data-cws]').forEach(e=>e.href=c.CWS_URL||'#');document.querySelectorAll('[data-edge]').forEach(e=>e.href=c.EDGE_URL||'#');
 const toggle=document.querySelector('[data-demo-toggle]');if(toggle){toggle.addEventListener('click',()=>{const masked=toggle.dataset.mode!=='masked';toggle.dataset.mode=masked?'masked':'original';toggle.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===(masked?'masked':'original'))));document.querySelectorAll('[data-mask]').forEach(e=>e.classList.toggle('mask',masked));document.querySelector('[data-demo-label]').textContent=masked?'Sensitive details are obscured locally':'Original fictional example';});}
 const buy=async ev=>{const btn=ev.currentTarget;const plan=btn.dataset.plan;const cfg=window.BUG_CAPSULE_CONFIG||{};const price=plan==='monthly'?cfg.PADDLE_PRICE_MONTHLY:cfg.PADDLE_PRICE_LIFETIME;const status=document.querySelector('[data-checkout-status]');const tell=m=>{if(status)status.textContent=m};
   if(!cfg.PADDLE_CLIENT_TOKEN||!price){tell('Checkout is not configured yet. The site owner must add the Paddle client-side token and price ID in config.js. No payment was attempted.');return;}
   if(!window.Paddle){tell('Paddle.js could not load. Check your connection or contact support; no payment was attempted.');return;}
   try{if(!window.__paddleReady){window.Paddle.Environment.set(cfg.PADDLE_ENV==='production'?'production':'sandbox');window.Paddle.Initialize({token:cfg.PADDLE_CLIENT_TOKEN});window.__paddleReady=true;}window.Paddle.Checkout.open({items:[{priceId:price,quantity:1}]});tell('Paddle checkout opened in a secure overlay.');}catch(e){tell('Checkout could not be opened. Please try again or contact support.');}
 };
 document.querySelectorAll('[data-buy]').forEach(b=>b.addEventListener('click',buy));
})();
