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
  cagir('create_expense', {
    p_household_id: output.es.ev,
    p_amount: Number(KURUS),
    p_category: 'groceries',
    p_spent_on: cagir('get_expenses', {}).today,
    p_payer: output.es.uye,
    p_request_id: kimlik(),
    p_note: typeof NOT === 'undefined' ? null : NOT,
  });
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
