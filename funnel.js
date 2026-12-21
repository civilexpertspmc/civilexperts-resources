/* CivilExperts PMC funnel logic. Works with the existing DPCS Apps Script (patched version). */
(function () {
  var C = window.CE_CONFIG || {};
  var qs = new URLSearchParams(location.search);

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2);
  }
  function visitorId() {
    var v = localStorage.getItem('ce_vid');
    if (!v) { v = Math.random().toString(36).slice(2, 10); localStorage.setItem('ce_vid', v); }
    return v;
  }
  function utm() {
    return {
      utm_source: qs.get('utm_source') || 'instagram',
      utm_medium: qs.get('utm_medium') || 'dm',
      utm_campaign: qs.get('utm_campaign') || C.CAMPAIGN_ID || '',
      utm_content: qs.get('utm_content') || qs.get('src') || ''
    };
  }
  function post(payload) {
    if (!C.SCRIPT_URL) return Promise.reject(new Error('not_configured'));
    return fetch(C.SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json(); });
  }
  function logView(page) {
    if (!C.SCRIPT_URL) return;
    var u = utm();
    post({ type: 'view', page: page, utm_source: u.utm_source, utm_medium: u.utm_medium, utm_campaign: u.utm_campaign,
      utm_content: u.utm_content, referrer: document.referrer || '', visitor_id: visitorId() }).catch(function () {});
  }

  window.CE = { qs: qs, utm: utm, post: post, logView: logView, uid: uid };

  /* ---------- access page ---------- */
  var form = document.getElementById('accessForm');
  if (form) {
    logView('access');
    var msg = document.getElementById('formMsg');
    var btn = document.getElementById('submitBtn');
    function say(t, err) { msg.textContent = t; msg.className = 'msg' + (err ? ' err' : ''); }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      say('');
      if (form.hp.value) return; // bot
      var name = form.name.value.trim();
      var wa = form.whatsapp.value.replace(/\D/g, '');
      if (wa.length === 12 && wa.indexOf('91') === 0) wa = wa.slice(2);
      if (name.length < 2) return say('Please enter your name.', true);
      if (!/^[6-9]\d{9}$/.test(wa)) return say('Enter a valid 10-digit WhatsApp number.', true);
      if (!form.role.value) return say('Please select your position.', true);
      if (!form.sites.value) return say('Please select your number of active sites.', true);
      if (!form.consent.checked) return say('Please tick the consent box to continue.', true);

      var u = utm();
      var sid = sessionStorage.getItem('ce_sid') || uid();
      sessionStorage.setItem('ce_sid', sid);
      var payload = {
        type: 'lead', submission_id: sid, name: name, whatsapp: '91' + wa,
        role: form.role.value, active_projects: form.sites.value,
        whatsapp_consent: 'YES',
        resource_requested: 'Video: ' + ((qs.get('kw') || '').toUpperCase() || 'GENERAL'),
        lead_source: 'INSTAGRAM', source_content_id: u.utm_content, campaign_id: u.utm_campaign,
        funnel_keyword: qs.get('kw') || '', hp: ''
      };
      btn.disabled = true; btn.textContent = 'Please wait...';
      post(payload).then(function (res) {
        if (res && res.ok) {
          sessionStorage.setItem('ce_lead', res.lead_id || '');
          var next = (C.SAMPLE_PAGE || 'sample.html') + '?lead=' + encodeURIComponent(res.lead_id || '') +
            '&kw=' + encodeURIComponent((qs.get('kw') || '').toUpperCase()) + '&utm_content=' + encodeURIComponent(u.utm_content) + '&utm_campaign=' + encodeURIComponent(u.utm_campaign);
          location.href = next;
        } else {
          btn.disabled = false; btn.textContent = 'Get my resource';
          say('We could not save your details (' + ((res && res.error) || 'error') + '). Please try again.', true);
        }
      }).catch(function (e) {
        btn.disabled = false; btn.textContent = 'Get my resource';
        say(e.message === 'not_configured' ? 'Form is not connected yet.' : 'Network problem. Please try again.', true);
      });
    });
  }

  /* ---------- resource page: the Reel keyword (kw) picks the resource from the RESOURCES sheet tab ---------- */
  var openBtn = document.getElementById('openBtn');
  if (openBtn) {
    logView('sample');
    var kw = (qs.get('kw') || '').toUpperCase().replace(/[^A-Z0-9_\-]/g, '');
    var box = document.getElementById('videoBox');
    var rmsg = document.getElementById('resMsg');
    var wa = document.getElementById('waBtn');
    function embedUrl(link) {
      var m = link.match(/drive\.google\.com\/file\/d\/([^\/?#]+)/);
      if (m) return 'https://drive.google.com/file/d/' + m[1] + '/preview';
      var y = link.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w\-]{6,})/);
      if (y) return 'https://www.youtube.com/embed/' + y[1];
      return '';
    }
    function setWa(title) {
      if (C.WHATSAPP_NUMBER) {
        wa.href = 'https://wa.me/' + C.WHATSAPP_NUMBER + '?text=' + encodeURIComponent('Hello CivilExperts PMC, I received ' + (title || 'the resource') + '.');
      } else { wa.style.display = 'none'; }
    }
    if (!C.SCRIPT_URL || !kw) {
      rmsg.textContent = 'Resource is not connected yet.'; setWa('');
    } else {
      fetch(C.SCRIPT_URL + '?action=resource&kw=' + encodeURIComponent(kw)).then(function (r) { return r.json(); }).then(function (res) {
        if (res && res.ok && res.link) {
          document.getElementById('resTitle').textContent = res.title || 'Your resource';
          document.getElementById('resLine').textContent = res.description || 'Thank you. Your resource is ready.';
          var emb = (res.type === 'video') ? embedUrl(res.link) : '';
          if (emb) { box.style.display = 'block'; box.innerHTML = '<iframe src="' + emb + '" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="' + (res.title || 'video').replace(/"/g, '') + '"></iframe>'; }
          openBtn.href = res.link; openBtn.style.display = 'block';
          openBtn.textContent = res.type === 'video' ? 'Open video in new tab' : res.type === 'spreadsheet' ? 'Open your spreadsheet' : res.type === 'pdf' ? 'Open your PDF' : 'Open your resource';
          setWa(res.title);
        } else {
          rmsg.textContent = 'This resource is not available right now. We will send it to you on WhatsApp.'; rmsg.className = 'msg err'; setWa('');
        }
      }).catch(function () { rmsg.textContent = 'Network problem. Please refresh the page.'; rmsg.className = 'msg err'; setWa(''); });
    }
  }
})();
