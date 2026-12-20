import { chance, clamp, dist, pick, rand, randInt } from '../utils.js';
import { createMonster, MONSTER_TYPES } from '../data/monsters.js';
import { ZONES, regionAt } from '../data/regions.js';
import { bumpStat } from './progress.js';
import { generateItem } from '../data/items.js';

/**
 * Rastgele dünya olayları. Kasabada ve zindanda tetiklenmez.
 * Her olayın bir ömrü vardır; kaçarsan kaybolur.
 */
const EVENT_POOL = [
  { id: 'rareHunt', weight: 30, minLevel: 2 },
  { id: 'ambush', weight: 22, minLevel: 3 },
  { id: 'wanderer', weight: 18, minLevel: 1 },
  { id: 'meteor', weight: 16, minLevel: 4 },
  { id: 'stranger', weight: 14, minLevel: 6 },
];

const REGION_HUNT = {
  forest: ['wolf', 'goblin'],
  ruins: ['skeleton', 'wraith'],
  ash: ['cinderHound', 'ashRevenant'],
  frost: ['frostWolf', 'iceGolem'],
  sanctum: ['arenaChampion'],
  wilds: ['wolf'],
};

export class WorldEvents {
  constructor(game) {
    this.game = game;
    this.nextIn = rand(45, 90);
    this.active = [];
    this.lastRegion = null;
    this.bloodmoon = null;
    this.nextBloodmoon = rand(420, 640);
    this.traderOffer = null;
    this.history = [];
  }

  reset() {
    this.nextIn = rand(45, 90);
    this.active = [];
    this.bloodmoon = null;
    this.nextBloodmoon = rand(420, 640);
    this.history = [];
  }

  update(dt) {
    const game = this.game;
    const player = game.player;
    if (!player || player.dead) return;

    // süresi biten olaylar ya da başka sahnede kalanlar
    this.active = this.active.filter((event) => {
      // Sahnede bırakılan gezgin/yabancı/krater, yeni olayların iki slotunu
      // dakikalarca işgal etmesin.
      if (event.sceneId && event.sceneId !== game.sceneId) return false;
      if (event.until > game.time) return true;
      if (event.kind === 'wanderer' || event.kind === 'stranger') {
        game.ui.toast(`${event.name} gözden kayboldu.`, 'warn');
      }
      return false;
    });

    // kan ayı (yalnızca gece)
    this.nextBloodmoon -= dt;
    if (this.nextBloodmoon <= 0) {
      this.nextBloodmoon = rand(520, 760);
      if ((game.hour >= 20 || game.hour < 4) && !this.bloodmoon) this.startBloodmoon();
    }
    if (this.bloodmoon && this.bloodmoon.until <= game.time) {
      this.bloodmoon = null;
      game.chat.system('[Olay] Kan Ayı çekildi. Dünya normale dönüyor.');
      game.ui.toast('Kan Ayı sona erdi.', 'good');
    }

    const region = game.currentRegion();
    if (!region || region === 'town' || region === 'krypt') {
      this.nextIn = Math.min(this.nextIn, 40);
      return;
    }

    this.nextIn -= dt;
    if (this.nextIn > 0) return;
    this.nextIn = rand(70, 130);
    if (this.active.length >= 2) return;
    this.trigger(region, player);
  }

  trigger(region, player) {
    const game = this.game;
    const options = EVENT_POOL.filter((event) => player.level >= event.minLevel);
    const total = options.reduce((sum, event) => sum + event.weight, 0);
    let roll = Math.random() * total;
    let chosen = options[0];
    for (const event of options) {
      roll -= event.weight;
      if (roll <= 0) { chosen = event; break; }
    }
    if (!chosen) return;
    this[chosen.id](region, player);
  }

  // ---------- Nadir av ----------
  rareHunt(region) {
    const game = this.game;
    const player = game.player;
    const list = REGION_HUNT[region] || REGION_HUNT.wilds;
    const typeId = pick(list);
    const type = MONSTER_TYPES[typeId];
    const angle = rand(0, Math.PI * 2);
    const distance = rand(280, 420);
    const bounds = game.world?.bounds || { w: 2000, h: 1500 };
    const x = clamp(player.x + Math.cos(angle) * distance, 40, bounds.w - 40);
    const y = clamp(player.y + Math.sin(angle) * distance, 40, bounds.h - 40);
    const level = clamp(player.level + randInt(1, 3), type.levelRange[0], 60);
    const monster = createMonster(typeId, level, x, y, {
      elite: true,
      danger: ZONES[region]?.danger || 1,
      event: true,
      despawnAt: game.time + 210,
    });
    if (!monster) return;
    monster.sceneId = game.sceneId;
    monster.aggroUntil = game.time + 9999;
    game.monsters.push(monster);
    game.addFx({ type: 'nova', x, y, radius: 90, color: '#fbbf24', life: 0.9 });
    game.chat.system(`[Nadir Av] ${monster.name} (Sv ${monster.level}) ${ZONES[region].name} bölgesinde görüldü!`);
    game.ui.toast(`Nadir av: ${monster.name}! 3 dakika içinde öldür.`, 'legendary');
    this.active.push({ kind: 'rareHunt', name: monster.name, ref: monster, sceneId: game.sceneId, until: game.time + 210 });
    this.history.push({ kind: 'rareHunt', at: game.time });
  }

  // ---------- Pusu ----------
  ambush(region) {
    const game = this.game;
    const player = game.player;
    const list = REGION_HUNT[region] || REGION_HUNT.wilds;
    const typeId = pick(list);
    const count = randInt(4, 6);
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + rand(-0.2, 0.2);
      const distance = rand(180, 250);
      const bounds = game.world?.bounds || { w: 2000, h: 1500 };
      const x = clamp(player.x + Math.cos(angle) * distance, 40, bounds.w - 40);
      const y = clamp(player.y + Math.sin(angle) * distance, 40, bounds.h - 40);
      const monster = createMonster(typeId, clamp(player.level + randInt(0, 2), 1, 60), x, y, {
        danger: ZONES[region]?.danger || 1,
        event: true,
        despawnAt: game.time + 160,
      });
      if (!monster) continue;
      monster.sceneId = game.sceneId;
      monster.aggroUntil = game.time + 60;
      monster.aggroRange = 900;
      game.monsters.push(monster);
    }
    game.addFx({ type: 'nova', x: player.x, y: player.y, radius: 220, color: '#ef4444', life: 0.7 });
    game.chat.system('[Pusu] Etrafın sarıldı! Kaçmak için kalabalığı yarmalısın.');
    game.ui.toast('Pusuya düştün! Etrafın sarıldı.', 'bad');
    bumpStat(player, 'ambushes', 1);
    this.active.push({ kind: 'ambush', name: 'Pusu', sceneId: game.sceneId, until: game.time + 160 });
    this.history.push({ kind: 'ambush', at: game.time });
  }

  // ---------- Gezgin ----------
  wanderer(region) {
    const game = this.game;
    const player = game.player;
    const angle = rand(0, Math.PI * 2);
    const distance = rand(140, 220);
    const bounds = game.world?.bounds || { w: 2000, h: 1500 };
    const x = clamp(player.x + Math.cos(angle) * distance, 40, bounds.w - 40);
    const y = clamp(player.y + Math.sin(angle) * distance, 40, bounds.h - 40);
    const price = Math.round(18 + player.level * 3.5);
    this.traderOffer = { price, potions: 2 };
    this.active.push({
      kind: 'wanderer', name: 'Gezgin Tüccar', x, y, sceneId: game.sceneId, until: game.time + 120,
      prompt: `E ile konuş · ${price} altına 2 iksir`,
    });
    game.addFx({ type: 'nova', x, y, radius: 50, color: '#fbbf24', life: 0.8 });
    game.chat.system(`[Gezgin] Bir tüccar ${ZONES[region]?.name || 'kırda'} yolunu kesti. Yaklaş ve E ile konuş.`);
    game.ui.toast('Gezgin tüccar yakında. E ile konuş.', 'warn');
    this.history.push({ kind: 'wanderer', at: game.time });
  }

  // ---------- Gök taşı ----------
  meteor(region) {
    const game = this.game;
    const player = game.player;
    const angle = rand(0, Math.PI * 2);
    const distance = rand(120, 300);
    const bounds = game.world?.bounds || { w: 2000, h: 1500 };
    const x = clamp(player.x + Math.cos(angle) * distance, 60, bounds.w - 60);
    const y = clamp(player.y + Math.sin(angle) * distance, 60, bounds.h - 60);
    const radius = 110;
    game.hazards = game.hazards || [];
    game.hazards.push({
      x, y, radius, dps: 26 + player.level * 2.4, until: game.time + 5.5, delay: 1.4, acc: 0, meteor: true, color: '#f97316', sceneId: game.sceneId,
    });
    game.addFx({ type: 'nova', x, y, radius: 150, color: '#fb923c', life: 1.0 });
    game.chat.system('[Gök Taşı] Gökyüzü yarıldı! Kırmızı çemberden çık.');
    game.ui.toast('Gök taşı düşüyor! Çemberden çık.', 'bad');
    const craterGold = randInt(60, 140) + player.level * 8;
    const craterXp = 120 + player.level * 18;
    this.active.push({
      kind: 'meteor', name: 'Gök Taşı', x, y, radius, sceneId: game.sceneId, until: game.time + 45,
      loot: { gold: craterGold, xp: craterXp }, collected: false,
    });
    this.history.push({ kind: 'meteor', at: game.time });
  }

  // ---------- Gizemli yabancı ----------
  stranger(region) {
    const game = this.game;
    const player = game.player;
    const angle = rand(0, Math.PI * 2);
    const distance = rand(160, 240);
    const bounds = game.world?.bounds || { w: 2000, h: 1500 };
    const x = clamp(player.x + Math.cos(angle) * distance, 40, bounds.w - 40);
    const y = clamp(player.y + Math.sin(angle) * distance, 40, bounds.h - 40);
    const hints = [
      'Dört mühür, dört lord. Kapılar yalnızca lordlar düşünce açılır.',
      'Kript\'in üçüncü katında bir lahit var. Üç katı bitirmeden açılmaz.',
      'Kan Sunağı gece yarısı senden bir şey ister. Korkma, dokun.',
      'Sessiz noktada kıpırdamadan dur. Dört saniye yeter.',
      'Derinde yenilenme neredeyse durur. İksirsiz inmek intihardır.',
    ];
    const hint = pick(hints);
    this.active.push({ kind: 'stranger', name: 'Kapüşonlu Yabancı', x, y, sceneId: game.sceneId, until: game.time + 130, hint, prompt: 'E ile dinle' });
    game.addFx({ type: 'nova', x, y, radius: 40, color: '#a78bfa', life: 0.8 });
    game.chat.system('[Yabancı] Kapüşonlu biri seni bekliyor. Yaklaş ve E ile dinle.');
    game.ui.toast('Gizemli bir yabancı yakında.', 'warn');
    this.history.push({ kind: 'stranger', at: game.time });
  }

  // ---------- Kan ayı ----------
  startBloodmoon() {
    const game = this.game;
    if (this.bloodmoon) return;
    this.bloodmoon = { until: game.time + 90, damage: 1.3, xp: 1.6 };
    game.chat.system('[Kan Ayı] Gökyüzü kızıla döndü. Yaratıklar daha güçlü, ganimet daha bol (90 sn).');
    game.ui.toast('Kan Ayı yükseldi! Ganimet +%60, hasar +%30.', 'legendary');
    game.addFx({ type: 'nova', x: game.player.x, y: game.player.y, radius: 400, color: '#ef4444', life: 1.4 });
    this.history.push({ kind: 'bloodmoon', at: game.time });
  }

  /** Etkileşim: E tuşu veya tıklama. En yakın olayı işler. */
  tryInteract() {
    const game = this.game;
    const player = game.player;
    if (!player || player.dead) return false;

    for (const event of this.active) {
      if (event.sceneId && event.sceneId !== game.sceneId) continue;
      if (event.kind === 'meteor') {
        if (event.collected) continue;
        if (dist(player.x, player.y, event.x, event.y) <= event.radius) {
          event.collected = true;
          game.addGold?.(event.loot.gold);
          game.gainXp(event.loot.xp);
          game.addFloatingText(event.x, event.y - 40, `+${event.loot.gold} altın`, '#fbbf24', false);
          game.ui.toast(`Krater: +${event.loot.gold} altın, +${event.loot.xp} XP`, 'good');
          bumpStat(player, 'meteors', 1);
          game.save();
          return true;
        }
        continue;
      }
      if (event.kind !== 'wanderer' && event.kind !== 'stranger') continue;
      if (dist(player.x, player.y, event.x, event.y) > 70) continue;

      if (event.kind === 'wanderer') {
        const offer = this.traderOffer || { price: 40, potions: 2 };
        if (player.gold < offer.price) {
          game.ui.toast(`Gezgin ${offer.price} altın istiyor. Yeterli altının yok.`, 'warn');
          return true;
        }
        player.gold -= offer.price;
        player.potions = Math.min(30, player.potions + offer.potions);
        game.ui.toast(`Gezgin: ${offer.potions} iksir aldın (-${offer.price} altın).`, 'good');
        game.chat.system('Gezgin Tüccar: "Derinde işine yarar. Dikkatli ol."');
        event.until = game.time;
        game.hud.refresh();
        game.save();
        return true;
      }

      if (event.kind === 'stranger') {
        game.chat.system(`[Yabancı] "${event.hint}"`);
        game.ui.toast('Yabancı bir ipucu fısıldadı.', 'warn');
        if (chance(0.4)) {
          const item = generateItem({ level: Math.max(3, player.level), rarityBias: 1.6 });
          if (item && game.receiveItem(item)) {
            game.ui.toast(`Yabancı sana ${item.name} verdi.`, 'legendary');
          }
        }
        event.until = game.time;
        bumpStat(player, 'strangers', 1);
        game.save();
        return true;
      }
    }
    return false;
  }

  /** Arayüz için aktif olay listesi. */
  list() {
    return this.active;
  }

  monsterDamageMultiplier() {
    return this.bloodmoon ? this.bloodmoon.damage : 1;
  }

  monsterXpMultiplier() {
    return this.bloodmoon ? this.bloodmoon.xp : 1;
  }
}
