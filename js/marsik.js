(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = $('stage'), speech = $('speech');
  const KEY = 'ocxo-marsik-state-v4';
  const LEGACY_KEY = 'ocxo-marsik-state-v3';
  const FEED_COOLDOWN = 10 * 60 * 1000;
  const ENERGY_COOLDOWN = 9 * 60 * 1000;
  const ACTIONS = ['petBtn', 'feedBtn', 'playBtn', 'energyDrinkBtn'];
  const defaults = {
    mood: 80, food: 75, energy: 92, activity: 35,
    lastFed: 0, lastEnergyDrink: 0, updatedAt: Date.now()
  };
  const tr = {
    ru: {
      themeDark:'🌙 Тёмная тема', themeLight:'☀️ Светлая тема',
      welcome:'Добро пожаловать! Единая комната стримера!',
      tag:'Маленький житель Ocxo_Room', hello:'Марсик сладко дремлет. Погладь его, чтобы поздороваться 💜',
      pet:'♡ Погладить', feed:'🍗 Дать вкусняшку', play:'🎮 Играть', energyDrink:'⚡ Дать энергетик',
      links:'Доступные сервисы стримера', mood:'Настроение', food:'Голод', energy:'Энергия', activity:'Активность',
      petted:'Мррр… Марсик мило жмурится и машет хвостиком 💜',
      fed:'Ням-ням! Марсик благодарно облизывается 🍗',
      played:'Ура! Марсик подпрыгивает и играет с хвостиком! 🎮',
      energized:'Марсик выпил энергетик! Энергия полностью восстановлена ⚡💜',
      tired:'Марсик немного устал. Дай ему отдохнуть 💤',
      busy:'Марсик сейчас занят! Подожди немного 💜',
      idle:'Мяу? Марсик что-то заметил 👀',
      hungry:'Марсик проголодался… 🍗',
      feedHint:'🍗 Дать вкусняшку', energyHint:'⚡ Дать баночку энергии',
      hint:'Ты напрямую влияешь на прогресс!', cool:'🍗 ',
      fallback:'Сервис', footer:'Ocxo_Room · сделано с 💜 и капелькой волшебства'
    },
    en: {
      themeDark:'🌙 Dark theme', themeLight:'☀️ Light theme',
      welcome:'Your space. Your tools. Welcome!',
      tag:'A little resident of Ocxo_Room', hello:'Marsik is having a sweet nap. Say hello 💜',
      pet:'♡ Pet', feed:'🍗 Feed', play:'🎮 Play', energyDrink:'⚡ Give energy drink',
      links:'Quick access', mood:'Mood', food:'Fullness', energy:'Energy', activity:'Activity',
      petted:'Purr… Marsik happily squints and swishes his tail 💜',
      fed:'Yum-yum! Marsik licks his lips gratefully 🍗',
      played:'Yay! Marsik jumps and plays with his tail! 🎮',
      energized:'Marsik drank an energy drink! Energy fully restored ⚡💜',
      tired:'Marsik is a little tired. Let him rest 💤',
      busy:'Marsik is busy right now! Please wait 💜',
      idle:'Meow? Marsik noticed something 👀',
      hungry:'Marsik is getting hungry… 🍗',
      feedHint:'🍗 Feed', energyHint:'⚡ Give energy drink',
      hint:'Progress is saved in this browser.', cool:'🍗 ',
      fallback:'Service', footer:'Ocxo_Room · made with 💜 and a little magic'
    }
  };

  let lang = 'ru';
  let busy = false;
  let idleTimer = null;
  let actionTimer = null;
  let state = { ...defaults };

  const clamp = value => Math.max(0, Math.min(100, Number.isFinite(Number(value)) ? Number(value) : 0));
  const readState = () => {
    try {
      let raw = localStorage.getItem(KEY);
      if (!raw) raw = localStorage.getItem(LEGACY_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      ['mood','food','energy','activity'].forEach(k => {
        if (Number.isFinite(Number(parsed[k]))) state[k] = clamp(parsed[k]);
      });
      state.lastFed = Number.isFinite(Number(parsed.lastFed)) ? Math.max(0, Number(parsed.lastFed)) : 0;
      state.lastEnergyDrink = Number.isFinite(Number(parsed.lastEnergyDrink)) ? Math.max(0, Number(parsed.lastEnergyDrink)) : 0;
      state.updatedAt = Number.isFinite(Number(parsed.updatedAt)) ? Number(parsed.updatedAt) : Date.now();
    } catch (_) { /* Повреждённое сохранение безопасно заменяется начальными значениями. */ }
  };
  const save = () => {
    state.updatedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) { /* localStorage может быть недоступен. */ }
  };
  const t = key => tr[lang][key];
  const say = message => { speech.textContent = message; };
  const applyElapsed = () => {
    const now = Date.now();
    const elapsedMinutes = Math.max(0, now - (Number(state.updatedAt) || now)) / 60000;
    if (!elapsedMinutes) return;
    state.food = clamp(state.food - elapsedMinutes * 0.16);
    state.mood = clamp(state.mood - elapsedMinutes * 0.035);
    state.energy = clamp(state.energy + elapsedMinutes * 0.12);
    state.activity = clamp(state.activity - elapsedMinutes * 0.10);
    state.updatedAt = now;
  };
  const draw = () => {
    ['mood','food','energy','activity'].forEach(key => {
      const value = clamp(state[key]);
      $(key + 'Val').textContent = Math.round(value) + '%';
      $(key + 'Bar').style.width = value + '%';
      $(key + 'Bar').setAttribute('aria-valuenow', String(Math.round(value)));
    });
  };
  const remaining = (timestamp, duration) => Math.max(0, duration - (Date.now() - Number(timestamp || 0)));
  const formatTime = milliseconds => {
    const seconds = Math.ceil(milliseconds / 1000);
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  };
  const updateCooldowns = () => {
    const feedLeft = remaining(state.lastFed, FEED_COOLDOWN);
    const energyLeft = remaining(state.lastEnergyDrink, ENERGY_COOLDOWN);
    $('feedBtn').textContent = feedLeft ? t('cool') + formatTime(feedLeft) : t('feed');
    $('energyDrinkBtn').textContent = energyLeft ? '⚡ ' + formatTime(energyLeft) : t('energyDrink');
    $('feedBtn').disabled = busy || feedLeft > 0;
    $('energyDrinkBtn').disabled = busy || energyLeft > 0;
    $('petBtn').disabled = busy;
    $('playBtn').disabled = busy;
  };
  const updateText = () => {
    $('welcome').textContent = t('welcome');
    $('petTag').textContent = t('tag');
    $('petBtn').textContent = t('pet');
    $('playBtn').textContent = t('play');
    $('linksTitle').textContent = t('links');
    $('moodLabel').textContent = t('mood');
    $('foodLabel').textContent = t('food');
    $('energyLabel').textContent = t('energy');
    $('activityLabel').textContent = t('activity');
    $('petHint').textContent = t('hint');
    $('themeBtn').textContent = document.body.classList.contains('light') ? t('themeDark') : t('themeLight');
    $('langBtn').textContent = lang === 'ru' ? '🇬🇧 EN' : '🇷🇺 RU';
    $('footerText').textContent = t('footer');
    updateCooldowns();
  };
  const renderLinks = () => {
    const nav = $('links');
    nav.replaceChildren();
    (window.OXCO_LINKS || []).forEach(item => {
      const a = document.createElement('a');
      a.className = 'link glass';
      a.href = item.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.style.setProperty('--glow', item.glow || '#ae6bff');
      const icon = item.icon || '🔗';
      if (/\.(gif|png|webp|svg|jpe?g)(\?.*)?$/i.test(icon)) {
        const image = document.createElement('img');
        image.src = icon; image.alt = ''; image.loading = 'lazy';
        image.onerror = () => {
          image.remove();
          const fallback = document.createElement('span');
          fallback.className = 'emoji'; fallback.textContent = '🔗'; a.prepend(fallback);
        };
        a.append(image);
      } else {
        const fallback = document.createElement('span');
        fallback.className = 'emoji'; fallback.textContent = icon; a.append(fallback);
      }
      const label = document.createElement('span');
      label.className = 'label'; label.textContent = item.label || t('fallback');
      a.append(label); nav.append(a);
    });
  };
  const clearActionClasses = () => stage.classList.remove('pet','feed','play','energize','welcome','blink','look','wiggle');
  const runAction = (className, duration, message) => {
    if (busy) { say(t('busy')); return false; }
    busy = true;
    clearActionClasses();
    void stage.offsetWidth;
    stage.classList.add(className);
    say(message);
    updateCooldowns();
    actionTimer = setTimeout(() => {
      stage.classList.remove(className);
      busy = false;
      actionTimer = null;
      updateCooldowns();
      if (state.food < 20) say(t('hungry'));
    }, duration);
    return true;
  };

  $('petBtn').addEventListener('click', () => {
    if (busy) return say(t('busy'));
    state.mood = clamp(state.mood + 8);
    state.activity = clamp(state.activity + 5);
    save(); draw(); runAction('pet', 1500, t('petted'));
  });
  $('feedBtn').addEventListener('click', () => {
    if (busy) return say(t('busy'));
    if (remaining(state.lastFed, FEED_COOLDOWN)) return updateCooldowns();
    state.lastFed = Date.now();
    state.food = clamp(state.food + 28);
    state.mood = clamp(state.mood + 3);
    save(); draw(); runAction('feed', 2100, t('fed')); updateCooldowns();
  });
  $('playBtn').addEventListener('click', () => {
    if (busy) return say(t('busy'));
    if (state.energy < 12) return say(t('tired'));
    state.energy = clamp(state.energy - 14);
    state.mood = clamp(state.mood + 12);
    state.activity = clamp(state.activity + 25);
    save(); draw(); runAction('play', 2200, t('played'));
  });
  $('energyDrinkBtn').addEventListener('click', () => {
    if (busy) return say(t('busy'));
    if (remaining(state.lastEnergyDrink, ENERGY_COOLDOWN)) return updateCooldowns();
    state.energy = 100;
    state.mood = clamp(state.mood + 5);
    state.lastEnergyDrink = Date.now();
    save(); draw(); runAction('energize', 3600, t('energized')); updateCooldowns();
  });
  $('themeBtn').addEventListener('click', () => {
    document.body.classList.toggle('light');
    try { localStorage.setItem('ocxo-theme', document.body.classList.contains('light') ? 'light' : 'dark'); } catch (_) {}
    updateText();
  });
  $('langBtn').addEventListener('click', () => {
    lang = lang === 'ru' ? 'en' : 'ru';
    document.documentElement.lang = lang;
    updateText();
    if (!busy) say(t('hello'));
  });

  const scheduleIdle = () => {
    clearTimeout(idleTimer);
    if (document.hidden || busy) return;
    idleTimer = setTimeout(() => {
      if (!document.hidden && !busy) {
        const choices = ['blink','look','wiggle'];
        const chosen = choices[Math.floor(Math.random() * choices.length)];
        clearActionClasses();
        stage.classList.add(chosen);
        setTimeout(() => stage.classList.remove(chosen), 900);
        if (Math.random() < 0.18) say(t('idle'));
      }
      scheduleIdle();
    }, 4500 + Math.random() * 8500);
  };

  readState();
  applyElapsed();
  draw();
  renderLinks();
  try { if (localStorage.getItem('ocxo-theme') === 'light') document.body.classList.add('light'); } catch (_) {}
  updateText();
  say(t('hello'));
  stage.classList.add('welcome');
  setTimeout(() => stage.classList.remove('welcome'), 1500);
  save();
  setInterval(() => {
    applyElapsed(); draw(); updateCooldowns(); save();
  }, 15000);
  setInterval(updateCooldowns, 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(idleTimer);
    else { applyElapsed(); draw(); updateCooldowns(); save(); scheduleIdle(); }
  });
  scheduleIdle();
})();
