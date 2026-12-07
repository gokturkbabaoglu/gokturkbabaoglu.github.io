/* Koyu / açık mod: bütün sayfalarda ortak.
   <head> içinde, stillerden önce yüklenir ki sayfa yanlış renkte parlamasın.
   Seçim yapılmadıysa tarayıcının/sistemin koyu-açık ayarını izler; düğmeyle yapılan seçim localStorage 'tema' anahtarında. */
(function () {
  var K = 'tema', root = document.documentElement;
  var mq = matchMedia('(prefers-color-scheme: dark)');
  function sys() { return mq.matches ? 'dark' : 'light'; }
  function saved() { try { return localStorage.getItem(K); } catch (e) { return null; } }
  function apply(t) {
    root.setAttribute('data-theme', t);
    root.style.colorScheme = t;
    var b = document.querySelector('.tema-btn');
    if (b) b.setAttribute('aria-label', t === 'dark' ? 'Açık moda geç' : 'Koyu moda geç'), b.title = b.getAttribute('aria-label');
    dispatchEvent(new CustomEvent('tema', { detail: t }));
  }
  apply(saved() || sys());
  mq.addEventListener('change', function () { if (!saved()) apply(sys()); });

  window.tema = {
    get: function () { return root.getAttribute('data-theme'); },
    set: function (t) { try { localStorage.setItem(K, t); } catch (e) {} apply(t); },
    toggle: function () { this.set(this.get() === 'dark' ? 'light' : 'dark'); }
  };

  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" class="gunes"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>' +
             '<svg viewBox="0 0 24 24" aria-hidden="true" class="ay"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>';
  function addButton() {
    if (document.querySelector('.tema-btn')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'tema-btn'; b.innerHTML = ICON;
    b.addEventListener('click', function () { window.tema.toggle(); });
    var ul = document.querySelector('.nav ul');
    if (ul) { var li = document.createElement('li'); li.appendChild(b); ul.appendChild(li); }
    else {
      var nav = document.querySelector('header nav');
      if (!nav) return;
      var cta = nav.querySelector('.cta');
      nav.insertBefore(b, cta);
    }
    apply(window.tema.get());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton);
  else addButton();
})();
