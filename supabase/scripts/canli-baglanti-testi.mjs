// Canlı haberleri gerçek bağlantılarla, uygulamanın kullandığı kütüphaneyle dener.
// Yalnızca yerel Supabase: npm ci && supabase start && node supabase/scripts/canli-baglanti-testi.mjs
// Kendi hesaplarını açar ve sonunda siler.
import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const ortam = Object.fromEntries(
  execFileSync('supabase', ['status', '-o', 'env'], { stdio: ['ignore', 'pipe', 'ignore'] })
    .toString()
    .split('\n')
    .map((satir) => satir.match(/^(\w+)="?(.*?)"?$/))
    .filter(Boolean)
    .map(([, ad, deger]) => [ad, deger]),
);
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(ortam.API_URL ?? '')) {
  console.error('Bu betik yalnızca yerel Supabase’e karşı çalışır.');
  process.exit(1);
}

const SINIR_MS = 5000; // H12.5
const SESSIZLIK_MS = 1500; // Haber geldikten sonra, başkasına da gidiyor mu diye beklenir.
const secenekler = { auth: { persistSession: false, autoRefreshToken: false } };
const yonetici = createClient(ortam.API_URL, ortam.SERVICE_ROLE_KEY, secenekler);
const acilanlar = [];
let hata = 0;
let enUzun = 0;

const esit = (aciklama, beklenen, gelen) => {
  const [b, g] = [JSON.stringify(beklenen), JSON.stringify(gelen)];
  if (b === g) return console.log(`ok - ${aciklama}`);
  console.log(`HATA - ${aciklama} (beklenen: ${b}, gelen: ${g})`);
  hata = 1;
};
const bekle = (ms) => new Promise((bitti) => setTimeout(bitti, ms));

async function kisi(ad) {
  const istemci = createClient(ortam.API_URL, ortam.ANON_KEY, secenekler);
  const { data, error } = await istemci.auth.signUp({
    email: `${ad.toLowerCase()}-${randomUUID()}@example.com`,
    password: 'deneme-1234',
    options: { data: { display_name: ad } },
  });
  if (error) throw error;
  acilanlar.push({ istemci, id: data.user.id });
  const cagir = async (fonksiyon, girdi) => {
    const yanit = await istemci.rpc(fonksiyon, girdi);
    if (yanit.error || !yanit.data.ok) {
      throw new Error(`${ad} ${fonksiyon}: ${JSON.stringify(yanit.error ?? yanit.data)}`);
    }
    return yanit.data;
  };
  return { ad, id: data.user.id, kanal: `user:${data.user.id}`, istemci, gelen: [], cagir };
}

/** Kanala bağlanır, sonucu döndürür. "hazir": veritabanından gelen haberler
 *  de ulaşıyor; "reddedildi": izin yok. */
function baglan({ istemci }, konu, defter, { ozel = true, tablolar = [] } = {}) {
  return new Promise((bitti) => {
    setTimeout(() => bitti('zaman aşımı'), 20000).unref();
    const kanal = istemci
      .channel(konu, { config: { private: ozel, broadcast: { replication_ready: true } } })
      .on('broadcast', { event: '*' }, (haber) => defter.push({ olay: haber.event, veri: haber.payload }))
      .on('system', {}, (bilgi) => {
        if (bilgi.extension === 'system' && bilgi.status === 'ok') bitti('hazir');
      });
    for (const schema of tablolar) {
      kanal.on('postgres_changes', { event: '*', schema }, (veri) => defter.push({ olay: 'tablo', veri }));
    }
    kanal.subscribe((durum, sorun) => {
// Yeni açılan sunucu ilk denemede geçici hata verebilir; kütüphane kendisi yeniden dener.
      if (durum === 'CHANNEL_ERROR' && /unauthorized/i.test(sorun?.message)) bitti('reddedildi');
    });
  });
}

const olaylar = (k) => [...new Set(k.gelen.map((h) => h.olay))].sort();

/** İşi yapar; alanların haberi süresinde aldığını, almayanlara hiç gitmediğini denetler. */
async function duyurulur(aciklama, is, alanlar, almayanlar, beklenen = ['tasks_changed']) {
  for (const k of [...alanlar, ...almayanlar]) k.gelen.length = 0;
  const basla = Date.now();
  const sonuc = await is();
  const eksik = () => alanlar.some((k) => beklenen.some((olay) => !olaylar(k).includes(olay)));
  while (eksik() && Date.now() - basla < SINIR_MS) await bekle(20);
  enUzun = Math.max(enUzun, Date.now() - basla);
  await bekle(SESSIZLIK_MS);
  for (const k of alanlar) esit(`${aciklama}: ${k.ad} alır`, beklenen, olaylar(k));
  for (const k of almayanlar) esit(`${aciklama}: ${k.ad} almaz`, [], olaylar(k));
  return sonuc;
}

async function calistir() {
  const [A, B, C, yabanci] = await Promise.all(['Ayse', 'Baris', 'Cem', 'Yabanci'].map(kisi));
  const kur = (k) =>
    k.cagir('create_household', { p_name: k.ad, p_type: 'couple', p_request_id: randomUUID() });
  const ekle = (k, evId, baslik, tekrar = 'as_needed') =>
    k.cagir('create_task', {
      p_household_id: evId, p_title: baslik, p_difficulty: 'easy', p_repeat: tekrar, p_request_id: randomUUID(),
    });
  const tamamla = (k, task, birlikte) =>
    k.cagir('complete_task', {
      p_task_id: task.id, p_due_on: task.due_on, p_together: birlikte, p_request_id: randomUUID(),
    });
  const ev = (await kur(A)).household;
  await B.cagir('join_household', { p_code: ev.invite.code });
  const evC = (await kur(C)).household;

  console.log('# Kanal izinleri');
  for (const k of [A, B, C]) {
    esit(`${k.ad} kendi kanalına bağlanır`, 'hazir', await baglan(k, k.kanal, k.gelen));
  }
  // Açılan deneme kanalları testin sonuna kadar dinlemeyi sürdürür.
  const sizinti = [];
  esit('başkasının kanalı reddedilir', 'reddedildi', await baglan(yabanci, A.kanal, sizinti));
  esit('ev kanalı yoktur', 'reddedildi', await baglan(yabanci, `household:${ev.id}`, sizinti));
  const [acik, tablo] = [await kisi('Acik'), await kisi('Tablo')];
  esit('aynı adlı açık kanal ayrı bir kanaldır', 'hazir', await baglan(acik, A.kanal, sizinti, { ozel: false }));
  await baglan(tablo, 'tablolar', sizinti, { ozel: false, tablolar: ['public', 'private'] });
  const oturumsuz = { istemci: createClient(ortam.API_URL, ortam.ANON_KEY, secenekler) };
  esit('oturumsuz bağlantı reddedilir', 'reddedildi', await baglan(oturumsuz, A.kanal, sizinti));

  console.log('# Değişiklikler (H12.5)');
  const { task } = await duyurulur('ekleme', () => ekle(A, ev.id, 'Çöp', 'daily'), [A, B], [C]);
  const { task: biten } = await duyurulur('tamamlama', () => tamamla(B, task, true), [A, B], [C]);
  await duyurulur('geri alma', () =>
    A.cagir('undo_completion', { p_completion_id: biten.last_completion.id }), [A, B], [C]);
  await duyurulur('düzenleme', () =>
    B.cagir('update_task', {
      p_task_id: task.id, p_title: 'Yeni', p_difficulty: 'hard', p_repeat: 'weekly',
      p_weekday: 1, p_month_day: null, p_assignee_member_id: null,
    }), [A, B], [C]);
  await duyurulur('silme', () => A.cagir('delete_task', { p_task_id: task.id }), [A, B], [C]);
  const adlandir = (k, ad) => k.cagir('update_display_name', { p_display_name: ad });
  await duyurulur('ad değiştirme', () => adlandir(B, 'Yeni ad'), [A, B], [C], ['household_changed']);
  await duyurulur('aynı ad', () => adlandir(B, 'Yeni ad'), [], [A, B, C]);
  await duyurulur('ad geri alma', () => adlandir(B, B.ad), [A, B], [C], ['household_changed']);

  console.log('# Giderler ve bütçe (H19.1)');
  const GIDER = ['expenses_changed'];
  const { today } = await A.cagir('get_expenses');
  const harca = (k, evId) =>
    k.cagir('create_expense', {
      p_household_id: evId, p_amount: 12550, p_category: 'groceries', p_spent_on: today,
      p_payer: 'shared', p_note: 'Pazar', p_request_id: randomUUID(),
    });
  const { expense } = await duyurulur('gider ekleme', () => harca(A, ev.id), [A, B], [C], GIDER);
  await duyurulur('gider düzenleme', () =>
    B.cagir('update_expense', { p_expense_id: expense.id, p_changes: { amount: 5 }, p_request_id: randomUUID() }),
    [A, B], [C], GIDER);
  await duyurulur('gider silme', () => A.cagir('delete_expense', { p_expense_id: expense.id }), [A, B], [C], GIDER);
  await duyurulur('bütçe belirleme', () =>
    B.cagir('set_budget', { p_household_id: ev.id, p_amount: 500, p_request_id: randomUUID() }), [A, B], [C], GIDER);
  await duyurulur('bütçe kaldırma', () =>
    A.cagir('remove_budget', { p_household_id: ev.id, p_request_id: randomUUID() }), [A, B], [C], GIDER);
  esit('haber, kendi kimliğinden başka veri taşımaz', ['id'],
    [...new Set([A, B].flatMap((k) => k.gelen.flatMap((h) => Object.keys(h.veri))))]);

  console.log('# Oyunlaştırma ayarı (H25.5)');
  const AYAR = ['household_changed'];
  const ayarla = (k, acik) =>
    k.cagir('set_game_enabled', { p_household_id: ev.id, p_enabled: acik, p_request_id: randomUUID() });
  await duyurulur('ayarı açma', () => ayarla(A, true), [A, B], [C], AYAR);
  esit('ayar haberi kendi kimliğinden başka veri taşımaz', ['id'],
    [...new Set([A, B].flatMap((k) => k.gelen.flatMap((h) => Object.keys(h.veri))))]);
  esit('Baris haberden sonra yeni ayarı okur', true, (await B.cagir('get_game_setting')).game_enabled);
  await duyurulur('aynı ayar', () => ayarla(B, true), [], [A, B, C]);
  const { task: kolay } = await ekle(A, ev.id, 'Teşekkürlük');
  const { task: yapilan } = await tamamla(A, kolay, false);
  const tesekkur = () => B.cagir('thank_completion', { p_completion_id: yapilan.last_completion.id });
  await bekle(SESSIZLIK_MS);
  await duyurulur('teşekkür (H32.8)', tesekkur, [A, B], [C]);
  esit('teşekkür haberi kendi kimliğinden başka veri taşımaz', ['id'],
    [...new Set([A, B].flatMap((k) => k.gelen.flatMap((h) => Object.keys(h.veri))))]);
  esit('Ayse haberden sonra teşekkürü okur', { points: 7, thanks: 'received' },
    (await A.cagir('get_tasks')).tasks.find((t) => t.id === kolay.id).last_completion.game);
  await duyurulur('yinelenen teşekkür', tesekkur, [], [A, B, C]);
  const odul = (k, baslik) =>
    k.cagir('set_reward', { p_household_id: ev.id, p_title: baslik, p_request_id: randomUUID() });
  await duyurulur('ödül yazma (H32.8)', () => odul(A, 'Film gecesi'), [A, B], [C]);
  esit('ödül haberi metni taşımaz', ['id'],
    [...new Set([A, B].flatMap((k) => k.gelen.flatMap((h) => Object.keys(h.veri))))]);
  esit('Baris haberden sonra ödülü okur', 'Film gecesi', (await B.cagir('get_home_week')).reward.title);
  await duyurulur('aynı ödül', () => odul(B, 'Film gecesi'), [], [A, B, C]);
  await duyurulur('ödülü kaldırma', () =>
    B.cagir('remove_reward', { p_household_id: ev.id, p_request_id: randomUUID() }), [A, B], [C]);
  await duyurulur('ayarı kapatma', () => ayarla(B, false), [A, B], [C], AYAR);

  console.log('# Görev takası (H34.8)');
  const uyeler = (await A.cagir('get_my_household')).household.members;
  const sorumlu = (k, baslik) =>
    A.cagir('create_task', {
      p_household_id: ev.id, p_title: baslik, p_difficulty: 'easy', p_repeat: 'daily', p_request_id: randomUUID(),
      p_assignee_member_id: uyeler.find((u) => u.is_me === (k === A)).member_id,
    });
  const [{ task: aninki }, { task: bninki }] = [await sorumlu(A, 'Toz'), await sorumlu(B, 'Cam')];
  await bekle(SESSIZLIK_MS);
  const takasAc = () =>
    A.cagir('open_swap', {
      p_household_id: ev.id, p_my_task_id: aninki.id, p_my_day: aninki.turn.day, p_my_difficulty: aninki.difficulty,
      p_their_task_id: bninki.id, p_their_day: bninki.turn.day, p_their_difficulty: bninki.difficulty,
      p_request_id: randomUUID(),
    });
  const ilkTakas = (await duyurulur('takas isteği', takasAc, [A, B], [C])).swaps.outgoing[0].id;
  esit('takas haberi kendi kimliğinden başka veri taşımaz', ['id'],
    [...new Set([A, B].flatMap((k) => k.gelen.flatMap((h) => Object.keys(h.veri))))]);
  esit('Baris haberden sonra isteği okur', ilkTakas, (await B.cagir('get_tasks')).swaps.incoming[0]?.id);
  await duyurulur('ret', () => B.cagir('reject_swap', { p_swap_id: ilkTakas }), [A, B], [C]);
  await duyurulur('sonucu görme yalnızca gönderene', () =>
    A.cagir('dismiss_swap_result', { p_swap_id: ilkTakas }), [A], [B, C]);
  const ikinciTakas = (await takasAc()).swaps.outgoing[0].id;
  await bekle(SESSIZLIK_MS);
  const kabul = () => B.cagir('accept_swap', { p_swap_id: ikinciTakas });
  await duyurulur('kabul', kabul, [A, B], [C]);
  esit('Ayse haberden sonra yeni sorumluyu okur', B.ad,
    (await A.cagir('get_tasks')).tasks.find((t) => t.id === aninki.id).turn.assignee.display_name);
  await duyurulur('yinelenen kabul', kabul, [], [A, B, C]);
  // Sorumlusu ayrılan görev "Birlikte" olur ve ayrıca tasks_changed gönderir. Ayrılma testi yalnızca
  // üyelik haberini ölçtüğü için görevlerin sorumlusu burada kaldırılır.
  for (const { id, title } of [aninki, bninki]) {
    await A.cagir('update_task', {
      p_task_id: id, p_title: title, p_difficulty: 'easy', p_repeat: 'daily',
      p_weekday: null, p_month_day: null, p_assignee_member_id: null,
    });
  }
  await bekle(SESSIZLIK_MS);

  console.log('# Sahte haber');
  A.gelen.length = 0;
  const { data } = await acik.istemci.auth.getSession();
  for (const ozel of [true, false]) {
    await fetch(`${ortam.API_URL}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: {
        apikey: ortam.ANON_KEY,
        Authorization: `Bearer ${data.session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ messages: [{ topic: A.kanal, event: 'sahte', payload: {}, private: ozel }] }),
    });
  }
  await bekle(SESSIZLIK_MS);
  esit('başkası Ayse’ye haber gönderemez', [], olaylar(A));
  // Açık kanala düşen sahte haber yalnızca açık kanaldakine gider; sızıntı değildir.
  esit('sahte haber yalnızca açık kanalda kalır', ['sahte'], sizinti.splice(0).map((h) => h.olay));

  console.log('# Ayrılma ve katılma; bağlantılar açık kalır');
  const uyelik = (await B.cagir('get_my_household')).household.members.find((u) => u.is_me).member_id;
  await duyurulur('ayrılma', () => B.cagir('leave_household', { p_member_id: uyelik }),
    [A, B], [C], ['household_changed']);
  await duyurulur('ayrılmadan sonra', () => ekle(A, ev.id, 'Kalanın işi'), [A], [B, C]);
  await duyurulur('ayrılmadan sonra gider', () => harca(A, ev.id), [A], [B, C], GIDER);
  await duyurulur('ayrılanın adı değişince', () => adlandir(B, 'Gizli'), [B], [A, C], ['household_changed']);
  await C.cagir('delete_household', { p_household_id: evC.id });
  const { household: tek } = await A.cagir('get_my_household');
  const { invite } = await A.cagir('renew_invite_code', { p_current_code: tek.invite.code });
  await duyurulur('katılma', () => C.cagir('join_household', { p_code: invite.code }), [A, C], [B], ['household_changed']);
  const { task: ortak } = await duyurulur('katılan yeniden bağlanmadan', () => ekle(A, ev.id, 'Ortak'), [A, C], [B]);
  await tamamla(C, ortak, false);
  await bekle(SESSIZLIK_MS);

  console.log('# Hesap silme; silinenin bağlantısı açık kalır');
  await duyurulur('hesap silme', async () => {
    const { error } = await yonetici.auth.admin.deleteUser(C.id);
    if (error) throw error;
  }, [A], [B, C], ['household_changed', 'tasks_changed']);
  await duyurulur('hesap silindikten sonra', () => A.cagir('delete_task', { p_task_id: ortak.id }), [A], [B, C]);

  await duyurulur('ev silme', () => A.cagir('delete_household', { p_household_id: ev.id }), [A], [B, C], ['household_changed']);
  esit('sızma denemelerine hiçbir haber gelmedi', [], sizinti);
  console.log(`# En uzun haber süresi: ${enUzun} ms`);
}

try {
  await calistir();
} catch (sorun) {
  console.log(`HATA - ${sorun.stack ?? sorun}`);
  hata = 1;
}
for (const { istemci, id } of acilanlar) {
  await istemci.removeAllChannels();
  await yonetici.auth.admin.deleteUser(id);
}
process.exit(hata);
