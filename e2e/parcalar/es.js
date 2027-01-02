// Eşin telefonunun yerine geçer: yerel API'yi onun hesabıyla çağırır. ISLEM ne yapacağını söyler.
function istek(yol, govde, belge) {
  var yanit = http.post(SUNUCU + yol, {
    headers: {
      apikey: ANAHTAR,
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + (belge || ANAHTAR),
    },
    body: JSON.stringify(govde),
  });
  if (!yanit.ok) throw new Error(yol + ': HTTP ' + yanit.status);
  var veri = json(yanit.body);
  if (veri.ok === false) throw new Error(yol + ': ' + veri.error);
  return veri;
}
function kimlik() {
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () {
    return Math.floor(Math.random() * 16).toString(16);
  });
}
function cagir(ad, girdi) {
  return istek('/rest/v1/rpc/' + ad, girdi, output.es.belge);
}
/** Evdeki kişinin güncel koduyla eve girer. */
function gir() {
  var kod = istek('/rest/v1/rpc/get_my_household', {}, output.es.evSahibi).household.invite.code;
  var ev = cagir('join_household', { p_code: kod }).household;
  output.es.ev = ev.id;
  output.es.uye = ev.members.filter(function (uye) {
    return uye.is_me;
  })[0].member_id;
}

if (ISLEM === 'katil') {
  var kisi = istek('/auth/v1/token?grant_type=password', { email: EPOSTA, password: SIFRE });
  var es = istek('/auth/v1/signup', {
    email: 'es-' + EPOSTA,
    password: SIFRE,
    data: { display_name: 'Ortak' },
  });
  output.es = { belge: es.access_token, evSahibi: kisi.access_token };
  gir();
}
// Ayrıldıktan sonra; önce ekrandan "Kodu yenile"ye basılmış olmalı.
if (ISLEM === 'don') gir();
if (ISLEM === 'gider') {
  output.es.gider = cagir('create_expense', {
    p_household_id: output.es.ev,
    p_amount: Number(KURUS),
    p_category: typeof KATEGORI === 'undefined' ? 'groceries' : KATEGORI,
    p_spent_on: cagir('get_expenses', {}).today,
    p_payer: output.es.uye,
    p_request_id: kimlik(),
    p_note: typeof NOT === 'undefined' ? null : NOT,
  }).expense.id;
}
// Eşin son eklediği gider
if (ISLEM === 'gider-kategori' || ISLEM === 'gider-onceki-ay') {
  var bugun = cagir('get_expenses', {}).today;
  // Ayın ilk gününden bir gün önce
  var onceki = new Date(Date.parse(bugun.slice(0, 8) + '01') - 86400000).toISOString().slice(0, 10);
  cagir('update_expense', {
    p_expense_id: output.es.gider,
    p_changes: ISLEM === 'gider-kategori' ? { category: KATEGORI } : { spent_on: onceki },
    p_request_id: kimlik(),
  });
}
if (ISLEM === 'gider-sil') cagir('delete_expense', { p_expense_id: output.es.gider });
// SORUMLU 'es' ya da 'ev' (ev sahibi); verilmezse "Birlikte"
if (ISLEM === 'gorev') {
  var sorumlu = null;
  if (typeof SORUMLU !== 'undefined') {
    sorumlu = cagir('get_my_household', {}).household.members.filter(function (uye) {
      return uye.is_me === (SORUMLU === 'es');
    })[0].member_id;
  }
  cagir('create_task', {
    p_household_id: output.es.ev,
    p_title: AD,
    p_difficulty: ZORLUK,
    p_repeat: TEKRAR,
    p_assignee_member_id: sorumlu,
    p_request_id: kimlik(),
  });
}
// Eş, kendi BENIM adlı işini ev sahibinin SENIN adlı işiyle değiştirmeyi önerir.
if (ISLEM === 'takas-ac') {
  var isler = cagir('get_tasks', {}).tasks;
  var bul = function (ad) {
    return isler.filter(function (is) {
      return is.title === ad;
    })[0];
  };
  var benim = bul(BENIM);
  var senin = bul(SENIN);
  cagir('open_swap', {
    p_household_id: output.es.ev,
    p_my_task_id: benim.id,
    p_my_day: benim.turn.day,
    p_my_difficulty: benim.difficulty,
    p_their_task_id: senin.id,
    p_their_day: senin.turn.day,
    p_their_difficulty: senin.difficulty,
    p_request_id: kimlik(),
  });
}
// Eş, ev sahibinden gelen ilk isteği yanıtlar.
if (ISLEM === 'takas-kabul' || ISLEM === 'takas-ret') {
  cagir(ISLEM === 'takas-kabul' ? 'accept_swap' : 'reject_swap', {
    p_swap_id: cagir('get_tasks', {}).swaps.incoming[0].id,
  });
}
// GOREV adlı görevi, verilmezse ilk "Gerektiğinde" görevi yapar; BIRLIKTE 'evet' ise iki kişi adına.
// SAKLA verilirse kayıt o adla da tutulur; "is-geri-al" KAYIT ile onu geri alır, verilmezse sonuncuyu.
if (ISLEM === 'is') {
  var gorev = cagir('get_tasks', {}).tasks.filter(function (is) {
    return typeof GOREV === 'undefined' ? is.repeat === 'as_needed' : is.title === GOREV;
  })[0];
  output.es.kayit = cagir('complete_task', {
    p_task_id: gorev.id,
    p_due_on: gorev.due_on,
    p_together: typeof BIRLIKTE !== 'undefined' && BIRLIKTE === 'evet',
    p_request_id: kimlik(),
  }).task.last_completion.id;
  if (typeof SAKLA !== 'undefined') output.es[SAKLA] = output.es.kayit;
}
if (ISLEM === 'is-geri-al') {
  cagir('undo_completion', {
    p_completion_id: output.es[typeof KAYIT === 'undefined' ? 'kayit' : KAYIT],
  });
}
// Ev sahibinin GOREV adlı görevdeki son işine teşekkür eder.
if (ISLEM === 'tesekkur') {
  var yapilan = cagir('get_tasks', {}).tasks.filter(function (is) {
    return is.title === GOREV;
  })[0];
  cagir('thank_completion', { p_completion_id: yapilan.last_completion.id });
}
if (ISLEM === 'oyun') {
  cagir('set_game_enabled', {
    p_household_id: output.es.ev,
    p_enabled: ACIK === 'evet',
    p_request_id: kimlik(),
  });
}
if (ISLEM === 'odul') {
  cagir('set_reward', { p_household_id: output.es.ev, p_title: AD, p_request_id: kimlik() });
}
if (ISLEM === 'odul-kaldir') {
  cagir('remove_reward', { p_household_id: output.es.ev, p_request_id: kimlik() });
}
if (ISLEM === 'butce') {
  cagir('set_budget', {
    p_household_id: output.es.ev,
    p_amount: Number(KURUS),
    p_request_id: kimlik(),
  });
}
if (ISLEM === 'ad') cagir('update_display_name', { p_display_name: 'Yeniad' });
if (ISLEM === 'ayril') cagir('leave_household', { p_member_id: output.es.uye });
