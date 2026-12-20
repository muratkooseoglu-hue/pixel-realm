/**
 * Klan, takas, 9 yuvalı çubuk ve beceri ağacı verisi doğrulaması.
 * Çalıştırma: node dev/verify-features.mjs
 */
import { TREE_NODES, TREE_BRANCHES } from '../js/data/passive-tree.js';
import { LOADOUT_SIZE, DEFAULT_LOADOUT } from '../js/data/actives.js';
import { createProgress } from '../js/systems/progress.js';
import { ensureSkills, swapLoadout, setLoadoutSlot } from '../js/systems/skills.js';
import {
  CLAN_CREATE_COST, addClanXp, canCreateClan, clanBonuses, clanMemberCap, clanXpNeeded,
  createClan, disbandClan, inviteMember, kickMember,
} from '../js/systems/clan.js';
import { TradeSystem } from '../js/systems/trade.js';

let failures = 0;
function check(name, condition, detail = '') {
  if (condition) {
    console.log(`ok   ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// ---------- Beceri ağacı ----------
const branchCounts = Object.fromEntries(Object.keys(TREE_BRANCHES).map((id) => [
  id, TREE_NODES.filter((node) => node.branch === id).length,
]));
check('ağaç 41 düğüm', TREE_NODES.length === 41, String(TREE_NODES.length));
check('her kolda 10 düğüm', Object.values(branchCounts).every((count) => count === 10), JSON.stringify(branchCounts));
check('tüm düğümlerde ring/slot var', TREE_NODES.every((node) => node.id === 'core' || (Number.isInteger(node.ring) && Number.isInteger(node.slot))));
const allIds = new Set(TREE_NODES.map((node) => node.id));
const missingReq = TREE_NODES.flatMap((node) => [...(node.req || []), ...(node.reqAny || [])])
  .filter((id) => !allIds.has(id));
check('bağlantı kimlikleri geçerli', missingReq.length === 0, [...new Set(missingReq)].join(', '));
const collisions = [];
for (const branch of Object.keys(TREE_BRANCHES)) {
  const seen = new Set();
  for (const node of TREE_NODES.filter((entry) => entry.branch === branch)) {
    const key = `${node.ring}:${node.slot}`;
    if (seen.has(key)) collisions.push(`${branch} ${key}`);
    seen.add(key);
  }
}
check('aynı halkada konum çakışması yok', collisions.length === 0, collisions.join(', '));

// ---------- 9 yuvalı çubuk ----------
check('LOADOUT_SIZE 9', LOADOUT_SIZE === 9, String(LOADOUT_SIZE));
check('varsayılan çubuklar 9 elemanlı', Object.values(DEFAULT_LOADOUT).every((list) => list.length === 9));

const player = {
  name: 'Deneme', cls: 'warrior', level: 30, gold: 9000,
  progress: createProgress(),
};
const skills = ensureSkills(player);
check('çubuk 9 yuvaya tamamlanır', skills.loadout.length === 9, String(skills.loadout.length));
skills.active.ground_slam = 1;
skills.ranks.ground_slam = 1;
const placed = setLoadoutSlot(player, 8, 'ground_slam');
check('8. yuvaya yetenek kuşanılır', placed.ok && ensureSkills(player).loadout[8] === 'ground_slam');
const first = ensureSkills(player).loadout[0];
const swapped = swapLoadout(player, 0, 8);
check('yuvalar yer değiştirir', swapped.ok && ensureSkills(player).loadout[0] === 'ground_slam' && ensureSkills(player).loadout[8] === first);

// ---------- Klan ----------
const early = { ...player, level: 3, progress: createProgress() };
check('seviye yetersizken klan kurulamaz', !canCreateClan(early).ok);
const poor = { ...player, gold: 10, progress: createProgress() };
check('altın yetersizken klan kurulamaz', !canCreateClan(poor).ok);

const founder = { ...player, progress: createProgress() };
const created = createClan(founder, { name: 'Gece Kardeşliği', tag: 'gkb', emblem: '🐺', color: 'violet' });
check('klan kurulur', created.ok && founder.progress.clan?.tag === 'GKB');
check('kuruluş altını düşer', founder.gold === 9000 - CLAN_CREATE_COST, String(founder.gold));
check('klan 1. seviye başlar', founder.progress.clan.level === 1 && founder.progress.clan.members.length === 1);
check('seviye bonusu hesaplanır', clanBonuses(founder.progress.clan).hpPct === 1);
check('üye limiti seviyeyle büyür', clanMemberCap(founder.progress.clan) === 8, String(clanMemberCap(founder.progress.clan)));

const botA = { id: 'bot_a', name: 'Ayşe', cls: 'healer', level: 6 };
const botB = { id: 'bot_b', name: 'Bora', cls: 'mage', level: 7 };
check('klana üye davet edilir', inviteMember(founder, botA).ok && botA.clanId === founder.progress.clan.id);
check('dolu olmayan klana ikinci üye girer', inviteMember(founder, botB).ok);
check('aynı üye tekrar davet edilemez', !inviteMember(founder, botA).ok);

const cap = clanMemberCap(founder.progress.clan);
for (let i = 0; i < cap + 2; i += 1) {
  inviteMember(founder, { id: `bot_x${i}`, name: `Bot ${i}`, cls: 'warrior', level: 5 });
}
check('üye limiti aşılmaz', founder.progress.clan.members.length === cap, String(founder.progress.clan.members.length));
check('limit dolunca davet reddedilir', !inviteMember(founder, { id: 'bot_last', name: 'Son', cls: 'ranger', level: 5 }).ok);

const beforeLevel = founder.progress.clan.level;
let leveled = false;
for (let i = 0; i < 30; i += 1) {
  const result = addClanXp(founder, clanXpNeeded(founder.progress.clan.level) + 10, 20);
  if (result.leveled) leveled = true;
}
check('klan deneyimle seviye atlar', leveled && founder.progress.clan.level > beforeLevel,
  `${beforeLevel} → ${founder.progress.clan.level}`);
check('katkı liderin hanesine yazılır', founder.progress.clan.members[0].contribution > 0);

const kicked = kickMember(founder, botB.id);
check('üye klandan çıkarılır', kicked.ok && !founder.progress.clan.members.some((member) => member.id === botB.id));
check('lider çıkarılamaz', !kickMember(founder, 'self').ok);

const dissolved = disbandClan(founder);
check('klan dağıtılır', dissolved.ok && founder.progress.clan === null);

// ---------- Takas ----------
const game = {
  player: {
    name: 'Deneme', gold: 900,
    inventory: [
      { id: 'mine1', name: 'Kılıç', value: 400, rarity: 'rare', level: 10, slot: 'weapon' },
      { id: 'mine2', name: 'Zırh', value: 300, rarity: 'common', level: 8, slot: 'armor' },
    ],
  },
  chat: { system() {} },
  ui: { toast() {} },
};
const trade = new TradeSystem(game);
const bot = {
  id: 'bot_t', name: 'Tüccar', clsName: 'Savaşçı', level: 9, state: 'idle', gold: 500,
  tradeStock: [{ id: 'their1', name: 'Yüzük', value: 350, rarity: 'uncommon', level: 9, slot: 'ring' }],
};
check('takas açılır', trade.open(bot) && trade.session.mine.size === 0);
trade.toggleMine('mine1');
trade.toggleTheirs('their1');
trade.setGold(100);
check('altın teklifi sınırlanır', trade.session.myGold === 100);
trade.setGold(99999);
check('altın teklifi oyuncu altınıyla sınırlı', trade.session.myGold === 900, String(trade.session.myGold));
trade.setGold(100);
trade.session.myLock = true;
trade.session.theirLock = true;
trade.session.theirGold = 50;
trade.complete();
check('eşyalar yer değiştirir', game.player.inventory.some((item) => item.id === 'their1')
  && !game.player.inventory.some((item) => item.id === 'mine1') && bot.tradeStock.some((item) => item.id === 'mine1'));
check('altın iki yönde transfer edilir', game.player.gold === 850 && bot.gold === 550,
  `oyuncu ${game.player.gold}, bot ${bot.gold}`);
check('takas oturumu kapanır', trade.session === null);

console.log(failures ? `FEATURES_FAIL=${failures}` : 'FEATURES_OK');
process.exit(failures ? 1 : 0);
