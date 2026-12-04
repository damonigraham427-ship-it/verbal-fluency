// Verbal Fluency Test (Damoni, Dec 3, 2026) — recreated from the
// Wikipedia article "Verbal fluency test". Timed word production:
// 60 seconds per trial. Letter trials (F, A, S — the COWAT form the
// article names as most-used) and category trials (Animals — the
// article's NHANES form — and Fruits).
//
// Scoring follows the article's measures: total VALID words is the
// headline; repetitions are counted and reported separately, never
// added to the total. Letter trials: a word counts only if it starts
// with the trial letter; the same word with a different ending is
// excluded (COWAT rule, checked by stem). Proper nouns can NOT be
// checked by this page — that limit is stated on the results screen,
// never silently counted around. Category trials: words on the
// page's built-in list count; off-list words are reported separately
// as unverified, not counted.
(function () {
  var ANIMALS = ('aardvark alligator alpaca ant anteater antelope ape armadillo badger bat bear beaver bee beetle bison boar buffalo bull butterfly camel cat caterpillar cheetah chicken chimpanzee cicada clam cobra cockroach cod cow coyote crab crane cricket crocodile crow deer dog dolphin donkey dove dragonfly duck eagle eel elephant elk emu falcon ferret finch fish flamingo fly fox frog giraffe goat gorilla hamster hare hawk hedgehog heron herring hippopotamus hornet horse human hummingbird hyena iguana jaguar jellyfish kangaroo koala ladybug lamb lark leopard lion lizard llama lobster locust macaw mammoth manatee mantis marmot meerkat mink mole mollusk monkey moose mosquito moth mouse mule newt nightingale octopus opossum ostrich otter owl ox oyster panda panther parrot peacock pelican penguin pheasant pig pigeon piranha platypus polar bear pony porcupine possum prawn puffin puma python quail rabbit raccoon ram rat raven reindeer rhinoceros robin salamander salmon sardine scorpion seahorse seal shark sheep shrimp silkworm skunk sloth snail snake spider sponge squid squirrel stag stoat stork swan tapir termite tiger toad tortoise toucan turkey turtle viper vulture wallaby walrus warthog wasp weasel whale wolf wolverine wombat woodpecker worm yak zebra').split(' ');
  var FRUITS = ('apple apricot avocado banana blackberry blackcurrant blood orange blueberry boysenberry breadfruit cactus pear cantaloupe cherry clementine coconut cranberry currant date dragon fruit durian elderberry fig gooseberry grape grapefruit guava honeydew huckleberry jackfruit kiwi kumquat lemon lime longan loquat lychee mandarin mango mangosteen melon mulberry nectarine olive orange papaya passion fruit peach pear persimmon pineapple plantain plum plumcot pomegranate pomelo prickly pear quince raspberry rambutan redcurrant salak soursop strawberry tamarind tangerine watermelon').split(' ');
  var LISTS = { animals: ANIMALS, fruits: FRUITS };

  var trials = [];
  var cur = null;       // current trial def
  var entered = [];     // raw words this run, in order
  var left = 0;
  var timerId = null;
  var finished = false;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function store() { try { return JSON.parse(localStorage.getItem('verbalFluency') || '{"attempts":[]}'); } catch (e) { return { attempts: [] }; } }
  function saveAttempt(a) {
    var st = store();
    st.attempts = st.attempts || [];
    st.attempts.unshift(a);
    st.attempts = st.attempts.slice(0, 100);
    try { localStorage.setItem('verbalFluency', JSON.stringify(st)); } catch (e) { /* storage unavailable */ }
  }

  function stem(w) {
    // COWAT "same word, different ending" check: strip one common
    // ending; what is left is the stem compared across entries.
    var suf = ['ing', 'ed', 'es', 's'];
    for (var i = 0; i < suf.length; i++) {
      if (w.length > suf[i].length + 2 && w.slice(-suf[i].length) === suf[i]) return w.slice(0, -suf[i].length);
    }
    return w;
  }

  function score(trial, words) {
    var valid = [], reps = [], excluded = [];
    var seen = {}, stems = {};
    words.forEach(function (raw) {
      var w = raw.toLowerCase();
      if (!w) return;
      if (seen[w]) { reps.push(raw); return; }
      seen[w] = 1;
      if (trial.kind === 'letter') {
        if (w[0] !== trial.id.toLowerCase()) { excluded.push({ word: raw, why: 'does not start with ' + trial.id }); return; }
        var st = stem(w);
        if (stems[st] && stems[st] !== w) { excluded.push({ word: raw, why: 'same word as "' + stems[st] + '" with a different ending' }); return; }
        stems[st] = w;
        valid.push(raw);
      } else {
        var list = LISTS[trial.id] || [];
        if (list.indexOf(w) >= 0) valid.push(raw);
        else excluded.push({ word: raw, why: 'not in this page\u2019s ' + trial.label.toLowerCase() + ' list \u2014 unverified' });
      }
    });
    return { valid: valid, reps: reps, excluded: excluded };
  }

  function renderTrialList() {
    // Scroll book form (Damoni, Dec 3, 2026): the trials are compact
    // one-line rows in one book; a row opens its trial. The count
    // shows the latest attempt's valid words for that trial.
    var st = store();
    var lastBy = {};
    (st.attempts || []).forEach(function (a) { if (!lastBy[a.trial]) lastBy[a.trial] = a; });
    var ref = '';
    $('trial-list').innerHTML = '<div class="tp-book">' + trials.map(function (t, i) {
      if (t.reference) ref = '<p class="check-note">' + esc(t.reference) + '</p>';
      var last = lastBy[t.id];
      var count = last ? ('last: ' + last.valid + ' valid') : '60 seconds';
      return '<button type="button" class="tp-row" data-trial="' + t.id + '" style="cursor:pointer">' +
        '<span class="tp-row-name" style="flex:1;font-weight:600">' + (i + 1) + '. ' + esc(t.label) + '</span>' +
        '<span class="tp-row-count">' + count + '</span></button>';
    }).join('') + '</div>' + ref;
    $('trial-list').querySelectorAll('button[data-trial]').forEach(function (b) {
      b.addEventListener('click', function () { startTrial(b.getAttribute('data-trial')); });
    });
  }

  function renderHistory() {
    var st = store();
    var box = $('history');
    if (!st.attempts || !st.attempts.length) { box.innerHTML = '<p class="check-note">No attempts yet.</p>'; return; }
    box.innerHTML = st.attempts.map(function (a, i) {
      var d = new Date(a.ts);
      return '<div style="margin:6px 0"><button type="button" data-hist="' + i + '">' +
        esc(a.label) + ' \u00B7 ' + a.valid + ' valid \u00B7 ' + a.reps + ' repetitions \u00B7 ' +
        d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) +
        '</button><ol data-hist-list="' + i + '" hidden>' +
        a.words.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ol></div>';
    }).join('');
    box.querySelectorAll('button[data-hist]').forEach(function (b) {
      b.addEventListener('click', function () {
        var ol = box.querySelector('ol[data-hist-list="' + b.getAttribute('data-hist') + '"]');
        if (ol) ol.hidden = !ol.hidden;
      });
    });
  }

  function startTrial(id) {
    cur = trials.filter(function (t) { return t.id === id; })[0];
    if (!cur) return;
    entered = []; finished = false; left = cur.seconds || 60;
    $('trial-list').hidden = true;
    $('result-box').hidden = true;
    $('trial-box').hidden = false;
    $('trial-title').textContent = cur.label;
    $('trial-prompt').textContent = cur.prompt;
    $('trial-timer').textContent = left;
    $('trial-words').innerHTML = '';
    $('trial-count').textContent = '0 words entered';
    var inp = $('trial-input');
    inp.value = ''; inp.disabled = false;
    $('trial-add').disabled = false;
    $('trial-stop').disabled = false;
    inp.focus();
    clearInterval(timerId);
    timerId = setInterval(function () {
      left--;
      $('trial-timer').textContent = Math.max(0, left);
      if (left <= 0) finishTrial();
    }, 1000);
  }

  function addWords() {
    if (finished) return;
    var inp = $('trial-input');
    var parts = inp.value.split(/\s+/);
    parts.forEach(function (p) {
      var w = p.replace(/[^A-Za-z'-]/g, '');
      if (!w) return;
      entered.push(w);
      var li = document.createElement('li');
      li.textContent = w;
      $('trial-words').appendChild(li);
    });
    inp.value = '';
    $('trial-count').textContent = entered.length + (entered.length === 1 ? ' word' : ' words') + ' entered';
    inp.focus();
  }

  function finishTrial() {
    if (finished) return;
    finished = true;
    clearInterval(timerId);
    $('trial-input').disabled = true;
    $('trial-add').disabled = true;
    $('trial-stop').disabled = true;
    var sc = score(cur, entered);
    saveAttempt({ ts: new Date().toISOString(), trial: cur.id, label: cur.label, valid: sc.valid.length, reps: sc.reps.length, words: entered.slice() });
    $('trial-box').hidden = true;
    $('result-box').hidden = false;
    $('result-title').textContent = cur.label + ' \u2014 results';
    $('result-score').innerHTML = '<b>' + sc.valid.length + ' valid words</b> \u00B7 ' + sc.reps.length + ' repetitions (counted separately, not in the total)';
    var det = [];
    if (sc.excluded.length) det.push('Not counted: ' + sc.excluded.map(function (x) { return esc(x.word) + ' (' + esc(x.why) + ')'; }).join('; '));
    if (sc.reps.length) det.push('Repetitions: ' + sc.reps.map(esc).join(', '));
    $('result-detail').innerHTML = det.join('<br>');
    $('result-note').textContent = cur.kind === 'letter'
      ? 'Not checked by this page: proper nouns. On the real test, names of people or places do not count \u2014 if any word above is a name, it should come out of the total.'
      : 'Words not on this page\u2019s built-in list are shown as unverified and not counted. On the real test, a word counts if it really is a ' + (cur.id === 'animals' ? 'an animal' : 'a fruit') + ' \u2014 check the unverified ones yourself.';
    $('result-ref').textContent = cur.reference || '';
    $('result-words').innerHTML = entered.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('');
    renderHistory();
  }

  $('trial-add').addEventListener('click', addWords);
  $('trial-input').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); addWords(); } });
  $('trial-stop').addEventListener('click', finishTrial);
  $('result-again').addEventListener('click', function () {
    $('result-box').hidden = true;
    $('trial-list').hidden = false;
  });

  fetch('verbal-fluency.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
    trials = d.trials || [];
    renderTrialList();
    renderHistory();
  }).catch(function () {
    $('trial-list').innerHTML = '<p>Could not load the trials.</p>';
  });
})();
