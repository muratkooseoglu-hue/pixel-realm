import { AUTOSAVE_MS, CLOCK_START, DAY_LENGTH, INVENTORY_SIZE, MAP, PLAYER_MOVE_SPEED, POTION_COOLDOWN, POTION_STOCK_MAX, VIEW_ZOOM } from './config.js';
import { CLASSES, canEquip, xpNeeded } from './data/classes.js';
import { MONSTER_TYPES, BOSS_RESPAWN, createMonster } from './data/monsters.js';
import { HUNT_SPOT_BY_ID, HUNT_SPOTS, SLOT_BOSSES, spotsFor, slotBossFor, makeSpotItem } from './data/hunt-spots.js';
import { REGION_BOSS_BY_ID, dangerLabel } from './data/regions.js';
import { regionAtPosition } from './data/world-regions.js';
import { CHAT_REPLIES } from './data/names.js';
import { MATERIALS, rollMaterials } from './data/materials.js';
import { GEM_TYPES, addGem, gemLabel, rollGemDrop } from './systems/gems.js';
import { addItem, createPlayer, hydratePlayer, recalcStats } from './core/player.js';
import { rollDamage, rollMonsterDamage } from './systems/combat.js';
import { generateLoot, randomRareReward } from './systems/loot.js';
import {
  comboMultiplier, streakMultiplier, streakLootMultiplier, dangerMultipliers, regenRates, monsterXp, monsterGold,
  newcomerXpBonus, newcomerDamageReduction, mercyDamageReduction, mercyDamageBonus,
  critMultiplier,
} from './systems/balance.js';
import { ChatSystem } from './systems/chat.js';
import { NetClient } from './net/client.js';
import { isWeakHit, WEAK_DAMAGE } from './systems/weakpoint.js';
import { Market } from './systems/market.js';
import { BotSystem } from './systems/bots.js';
import { PartySystem } from './systems/party.js';
import { SocialSystem } from './systems/social.js';
import { TradeSystem } from './systems/trade.js';
import { addClanXp, clanBonuses, clanKillXp } from './systems/clan.js';
import { WorldBossSystem, WORLD_BOSS_ARENA, WORLD_BOSS_SAFE } from './systems/world-boss.js';
import { PerfMonitor } from './systems/perf.js';
import { stackDamage as stackDamageText } from './systems/damage-stack.js';
import { attachGoldLedger, tagGold } from './systems/economy.js';
import { cancelSwing, perfectTiming, punchFor, recoilFor, swingLockOf } from './systems/feel.js';
import { setShake } from './systems/shake.js';
import {
  gmSlotKey, loadSnapshotFull, loadSnapshotFullFrom, saveQuotaExceeded, saveSnapshot, saveSnapshotTo, storagePressure,
} from './systems/save.js';
import { deathHitLines, pushDeathHit } from './systems/death-summary.js';
import { planPotionPurchase } from './systems/potions.js';
import { playSfx, setMusicMood, setMusicIntensity, startMusic, updateAmbient } from './systems/audio.js';
import { ambientMix } from './systems/ambient.js';
import { markMonster, markItem } from './systems/codex.js';
import { SPARK_CAP } from './world/impact-fx.js';
import { trackWeekly } from './systems/weekly.js';
import { guideEvent } from './systems/guide.js';
import { shouldAutoSell, junkGold, junkProtection } from './systems/loot-filter.js';
import { setting } from './systems/settings.js';
import {
  addRested, claimDailyLogin, claimWorldBossDaily, codexDamageBonus, consumeRested,
  ensureRevamp, lastStandInfo, restInfo, weatherCombat,
} from './systems/revamp.js';
import { castAbility as castClassAbility } from './systems/abilities.js';
import { activeSkillForSlot, ensureSkills } from './systems/skills.js';
import { LOADOUT_SIZE, activesFor } from './data/actives.js';
import { addTitle, ensureProgress, markBossDead, isBossDead, bumpStat, setStatMax, hasDiscovered } from './systems/progress.js';
import { tickStatuses, isStunned, statusSpeedMultiplier } from './systems/status.js';
import { DISCOVERY_SITES, Exploration } from './systems/exploration.js';
import { Contracts } from './systems/contracts.js';
import { addRevivalXp, ensureRevival } from './systems/revival.js';
import { addMasteryXp, recordSynergy } from './systems/mastery.js';
import { isUnlocked, unlockWaystone } from './systems/travel.js';
import { updateEggs, onKillEggs, onForgeEggs } from './systems/eggs.js';
import {
  markSpotSeen, recordSlotBossKill, recordSpotKill, slotBossSummonCost, spotState, uniqueBossCount,
} from './systems/hunt.js';
import { Dailies } from './systems/dailies.js';
import { Dungeon } from './systems/dungeon.js';
import { Lairs } from './systems/lairs.js';
import { Questline } from './systems/questline.js';
import { Expeditions } from './systems/expeditions.js';
import { WorldEvents } from './systems/events.js';
import { updateMonster, updateHazards } from './systems/monster-ai.js';
import { initTooltip } from './ui/tooltip.js';
import { Hud } from './ui/hud.js';
import { ChatUI } from './ui/chat-ui.js';
import { InventoryUI } from './ui/inventory.js';
import { MarketUI } from './ui/market-ui.js';
import { ForgeUI } from './ui/forge-ui.js';
import { PartyUI } from './ui/party-ui.js';
import { ClanUI } from './ui/clan-ui.js';
import { FriendsUI } from './ui/friends-ui.js';
import { WorldBossUI } from './ui/world-boss-ui.js';
import { PlayerMenuUI } from './ui/player-menu-ui.js';
import { DmUI } from './ui/dm-ui.js';
import { TradeUI } from './ui/trade-ui.js';
import { JournalUI } from './ui/journal-ui.js';
import { DungeonUI } from './ui/dungeon-ui.js';
import { TravelUI } from './ui/travel-ui.js';
import { ContractsUI } from './ui/contracts-ui.js';
import { SkillsUI } from './ui/skills-ui.js';
import { StatsUI } from './ui/stats-ui.js';
import { HuntUI } from './ui/hunt-ui.js';
import { EquipmentShopUI } from './ui/equipment-shop-ui.js';
import { WorldMapUI } from './ui/world-map-ui.js';
import { CollectionUI } from './ui/collection-ui.js';
import { SettingsUI } from './ui/settings-ui.js';
import { PotionShopUI } from './ui/potion-shop-ui.js';
import { TouchControls } from './ui/touch.js';
import { GmUI } from './ui/gm-ui.js';
import { DebugUI } from './ui/debug-ui.js';
import { currentUser, isGmUser } from './systems/accounts.js';
import { closeAllPanels } from './ui/panels.js';
import { CreationScreen } from './ui/creation.js';
import { renderScene, renderMinimap, viewBench } from './world/render.js';
import { modelCache } from './world/model-bake.js';
import {
  NPCS, PORTALS, SCENES, ZONES, isTownPoint, findFreeSpot, moveWithCollision, nearestFreePoint,
  setGateStates, openGate, isPortalOpen, setScene, getScene,
} from './world/world.js';
import { chance, clamp, dist, dist2, fmt, pick, rand, randInt } from './utils.js';
import { COMBO_STEPS, strikeSoundLayers, strikeStep, strikeVisual } from './systems/combo.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.camera = { x: 0, y: 0, w: 0, h: 0 };
    // Görünüm yakınlaşması: kamera dünya birimini büyütür.
    this.zoom = VIEW_ZOOM;
    // Kamera yumuşatması: hedefin önüne bakan lookahead ofseti.
    this.camLook = { x: 0, y: 0 };
    this.camReady = false;
    // Vuruş hissi: kısa donma ve hasar parlaması.
    this.hitStop = 0;
    this.hurtFlash = 0;
    this.world = { bounds: MAP };
    this.time = 0;
    this.monsters = [];
    this.hazards = [];
    this.fx = [];
    this.floatingTexts = [];
    this.keys = new Set();
    this.player = null;
    this.running = false;
    this.lastFrame = 0;
    this.autosaveTimer = AUTOSAVE_MS / 1000;
    this.minimapTimer = 0;
    this.deathTimer = 0;
    this.deathDuration = 4;
    this.moveMarker = null;
    this.creation = null;
    this.unloadBound = false;
    this.resetting = false;
    this.lootApi = { generateLoot, randomRareReward };
    this.minimap = document.getElementById('minimap');
    this.sceneId = 'town';
    this.net = null;
    this.sceneSpawned = new Set();
    this.autoTargetAt = 0;
    // Geliştirici modu: ?debug=1 ile ölçüm paneli ve dev kısayolları açılır.
    this.debugEnabled = new URLSearchParams(window.location.search).get('debug') === '1';
    this.fps = 0;
    this.frameMs = 0;
    // Kare bütçesi ölçümü yalnızca debug modunda beslenir.
    this.perf = new PerfMonitor();
    // Görünüm ölçümü yalnızca debug'da: model/FX adımlarının kabul kapısı.
    if (this.debugEnabled) this.viewBench = (frames = 300) => viewBench(this, frames);

    // Dünya saati
    this.clock = CLOCK_START;
    this.hour = CLOCK_START;
    this.dayIndex = 0;
    this.combo = { stacks: 0, until: 0 };
    this.streak = { count: 0, until: 0, best: 0 };
    this.streakMilestones = new Set();
    this.recentDamage = [];
    // Ölüm özeti: son üç vuruş (kaynak + hasar + zaman).
    this.recentHits = [];
    this.lastQuotaWarnAt = -999;
    this.revampReady = false;
    this.nextDailyCheck = 0;
    this.autoPotionAt = 0;
    this.lastRegion = null;
    this.deepWarned = false;

    initTooltip();

    this.chat = new ChatSystem();
    this.chatUI = new ChatUI(this.chat, this);
    this.market = new Market(this);
    this.ui = new Hud(this);
    this.hud = this.ui;
    this.bots = new BotSystem(this);
    this.party = new PartySystem(this);
    this.social = new SocialSystem(this);
    this.trade = new TradeSystem(this);
    this.inventoryUI = new InventoryUI(this);
    this.marketUI = new MarketUI(this);
    this.forgeUI = new ForgeUI(this);
    this.partyUI = new PartyUI(this);
    this.clanUI = new ClanUI(this);
    this.friendsUI = new FriendsUI(this);
    this.worldBoss = new WorldBossSystem(this);
    this.worldBossUI = new WorldBossUI(this);
    this.playerMenu = new PlayerMenuUI(this);
    this.dmUI = new DmUI(this);
    this.tradeUI = new TradeUI(this);
    this.journalUI = new JournalUI(this);
    this.dungeonUI = new DungeonUI(this);
    this.travelUI = new TravelUI(this);
    this.contractsUI = new ContractsUI(this);
    this.skillsUI = new SkillsUI(this);
    this.statsUI = new StatsUI(this);
    this.huntUI = new HuntUI(this);
    this.equipmentShopUI = new EquipmentShopUI(this);
    this.worldMapUI = new WorldMapUI(this);
    this.gmUI = new GmUI(this);
    this.debugUI = new DebugUI(this);
    this.collectionUI = new CollectionUI(this);
    this.settingsUI = new SettingsUI(this);
    this.potionShopUI = new PotionShopUI(this);
    this.touchVector = null;
    this.touchAttack = 0;
    this.touch = new TouchControls(this);
    setMusicMood('town');

    this.exploration = new Exploration(this);
    this.contracts = new Contracts(this);
    this.dailies = new Dailies(this);
    this.dungeon = new Dungeon(this);
    this.lairs = new Lairs(this);
    this.events = new WorldEvents(this);
    this.questline = new Questline(this);
    this.expeditions = new Expeditions(this);

    this.bump = null;
    this.bumpCooldown = 0;
    this.interactPrompt = null;
    // Gecikmeli yetenek etkileri (meteor, ok yağmuru, tekillik...).
    this.timed = [];
    // GM karakter geçişi: null = ana karakter, aksi halde test yuvası (sınıf).
    this.characterSlot = null;
    this.loopStarted = false;

    this.boundLoop = this.loop.bind(this);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.bindInput();
  }

  resize() {
    const width = Math.max(320, window.innerWidth);
    const height = Math.max(320, window.innerHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(width * this.dpr);
    this.canvas.height = Math.floor(height * this.dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.camera.w = width / this.zoom;
    this.camera.h = height / this.zoom;
    if (this.player) this.updateCamera();
  }

  bindInput() {
    window.addEventListener('keydown', (event) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)) {
        event.preventDefault();
      }
      this.keys.add(event.code);
      if (!this.player) return;
      if (/^Digit[1-9]$/.test(event.code)) this.castAbility(Number(event.code.slice(5)) - 1);
      else if (event.code === 'KeyR') this.usePotion();
      else if (event.code === 'KeyI') this.inventoryUI.toggle();
      else if (event.code === 'KeyM') {
        this.worldMapUI.toggle();
      } else if (event.code === 'KeyP') {
        if (this.marketUI.isOpen()) this.marketUI.close();
        else this.marketUI.open('buy');
      } else if (event.code === 'KeyG') {
        if (this.partyUI.isOpen()) this.partyUI.close();
        else this.partyUI.open();
      } else if (event.code === 'KeyL') {
        this.clanUI.toggle();
      } else if (event.code === 'KeyY') {
        this.friendsUI.toggle();
      } else if (event.code === 'KeyF') {
        this.openForge();
      } else if (event.code === 'KeyJ') {
        this.noteEvent('journal');
        this.journalUI.toggle();
      } else if (event.code === 'KeyZ') {
        this.dungeonUI.toggle();
      } else if (event.code === 'KeyE') {
        this.interact();
      } else if (event.code === 'Space') {
        this.autoTarget();
      } else if (event.code === 'KeyT') {
        this.travelUI.toggle();
      } else if (event.code === 'KeyC') {
        this.contractsUI.toggle();
      } else if (event.code === 'KeyK') {
        this.skillsUI.toggle();
      } else if (event.code === 'KeyV') {
        this.statsUI.toggle();
      } else if (event.code === 'KeyB') {
        this.huntUI.toggle();
      } else if (event.code === 'KeyH') {
        if (this.player.gm) this.gmUI.toggle();
      } else if (event.code === 'F3') {
        event.preventDefault();
        this.debugUI.toggle();
      } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        this.tryDash();
      } else if (event.code === 'Tab') {
        this.cycleTarget();
      } else if (event.code === 'Escape') {
        // Aynı anda tek panel açık kalır; Escape hepsini kapatır.
        closeAllPanels();
      }
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());
    this.canvas.addEventListener('mousedown', (event) => this.onCanvasClick(event));
    this.canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      this.onCanvasRightClick(event);
    });
  }

  showCreation() {
    this.creation = new CreationScreen({
      onStart: ({ name, cls, appearance }) => {
        const player = createPlayer({ name, cls });
        if (appearance) player.progress.appearance = appearance;
        recalcStats(player);
        player.hp = player.stats.maxHp;
        this.start(player, []);
      },
    });
    this.creation.show();
  }

  start(player, savedListings = [], options = {}) {
    if (this.running || !player) return;
    this.player = player;
    // Altın erişimcisi: 60+ çağrı noktasını değiştirmeden giriş/çıkış ölçülür.
    attachGoldLedger(player);
    this.characterSlot = options.slot || null;
    player.classColor = CLASSES[player.cls].color;
    // GM hesabı: test paneli ve hile modları açılır (kayda yazılmaz).
    player.gm = isGmUser(currentUser());
    player.gmGod = false;
    player.gmOneShot = false;
    player.gmFast = false;
    player.dead = false;
    player.resting = false;
    // Parti kayda yazılır; botlar doğduktan sonra geçerli kimlikler süzülür.
    player.party = Array.isArray(player.party) ? player.party.slice(0, 3) : [];
    player.aimAngle = -0.35;
    player.bumpTimer = 0;
    player.dash = null;
    player.dashCd = 0;
    player.vx = 0;
    player.vy = 0;
    player.shield = player.shield || { amount: 0, until: 0 };
    player.status = player.status || {};
    player.combatTimer = 0;
    recalcStats(player);

    const progress = ensureProgress(player);
    // Depolama dolmak üzereyse açılışta bir kez dışa aktarma önerilir.
    this.checkStoragePressure();
    this.clock = Number.isFinite(progress.clock) ? progress.clock : CLOCK_START;
    this.hour = this.clock;
    this.dayIndex = Number.isFinite(progress.dayIndex) ? progress.dayIndex : 0;
    if (Number.isFinite(progress.clock) && progress.clock > 0) {
      this.clock = this.clock % 24;
    }

    // Kayıtlı haritayı yükle (yoksa kasaba).
    const savedScene = SCENES[progress.scene] ? progress.scene : 'town';
    this.sceneId = savedScene;
    setScene(savedScene);
    this.sceneSpawned = new Set();
    this.applyGateStates();

    // Konum kayıtlı sahnenin sınırlarına sığmıyorsa giriş noktasına alınır.
    if (!Number.isFinite(player.x) || player.x < 24 || player.x > MAP.w - 24
      || !Number.isFinite(player.y) || player.y < 24 || player.y > MAP.h - 24) {
      const entry = getScene()?.entry || { x: 700, y: 970 };
      player.x = entry.x;
      player.y = entry.y;
    }
    // Kayıtlı konum bir engelin içinde kalmış olabilir (harita büyüdü / dekor
    // yeniden üretildi). Doğduğu yerde sıkışmayı önlemek için en yakın boş
    // noktaya taşı.
    const safeStart = nearestFreePoint(player.x, player.y, 14, 320);
    player.x = safeStart.x;
    player.y = safeStart.y;

    this.market.restore(options.market);
    this.market.restorePlayerListings(savedListings);
    this.market.seed();
    this.bots.spawnAll();
    // Kayıtlı parti üyelerini geri bağla: bot kimlikleri sabit, seviyeleri kayıtlı.
    const partyIds = new Set(this.bots.bots.map((bot) => bot.id));
    player.party = player.party.filter((id) => partyIds.has(id));
    for (const bot of this.bots.bots) {
      if (!player.party.includes(bot.id)) continue;
      bot.partyId = 'player';
      bot.sceneId = savedScene;
      bot.x = clamp(player.x + rand(-70, 70), 60, MAP.w - 60);
      bot.y = clamp(player.y + rand(-70, 70), 60, MAP.h - 60);
      bot.hp = bot.maxHp;
    }
    this.spawnSceneMonsters(savedScene);
    this.lairs.ensureEntrances(savedScene);
    this.expeditions?.announce(savedScene);
    recordSynergy(player);
    this.contracts.ensure();

    this.ui.setPlayer(player);
    this.inventoryUI.render();
    this.journalUI.refresh();
    this.dungeonUI.refresh();
    this.skillsUI.refresh();
    this.statsUI.refresh();
    this.updateCamera();
    this.dailies.ensure();

    this.chat.system(`Pixel Realm'e hoş geldin, ${player.name}!`);
    this.chat.system('Orman\'da kurtları avlayarak başla. Yaratığa tıklaman yeterli.');
    this.chat.system('Yeni: keşif noktalarını bul (E), geçitleri bossları yenerek aç, J ile günlüğü aç.');
    this.chat.system('Space: en yakın rakibi hedef al ve vur. Shift: atılma (kısa süreli sıyrılma).');
    this.chat.system('T: yol taşı seyahati. C: sözleşmeler. Sağ üstteki hoparlörle sesi kapatabilirsin.');
    this.chat.market('Pazar yerinde taze ilanlar var. Göz atmak için P tuşuna bas.');
    this.chat.system('Grup için G, demirci için F, zindan için Krypt Kapısı\'na tıkla.');
    if (player.gm) {
      this.chat.system('[GM] Yönetici modu açık. H tuşuyla her eşyayı verebilir, her şeyi test edebilirsin.');
    }
    if (savedListings.length) this.chat.system('Kayıt yüklendi. Kaldığın yerden devam ediyorsun.');

    if (!this.unloadBound) {
      this.unloadBound = true;
      window.addEventListener('beforeunload', () => this.save());
    }

    this.running = true;
    if (!this.net) this.net = new NetClient(this);
    this.net.start();
    this.lastFrame = performance.now();
    if (this.debugEnabled) {
      this.debugUI?.open();
      // ?scene=forest — yalnızca debug modunda, kayda yazmadan sahne atlaması.
      const devScene = new URLSearchParams(window.location.search).get('scene');
      if (devScene && devScene !== this.sceneId && SCENES[devScene]) {
        this.goToScene(devScene, null, { skipSave: true });
        this.ui.toast(`[DEV] ${SCENES[devScene].name} — kayda yazılmadı.`, 'good');
      }
    }
    if (!this.loopStarted) {
      this.loopStarted = true;
      requestAnimationFrame(this.boundLoop);
    }
  }

  // ---------- Dünya / Sahneler ----------
  /** Kayıtlı boss durumuna göre sahne geçitlerini açar/kapatır. */
  applyGateStates() {
    const gates = {};
    if (this.player) {
      for (const portal of PORTALS) {
        if (!portal.requires) continue;
        gates[portal.id] = isBossDead(this.player, portal.requires.boss);
      }
    }
    setGateStates(gates);
  }

  /** Sahne içindeki konuma göre yaratık seviyesi (girişe yakın = zayıf). */
  sceneLevelFor(type, x, y) {
    const [min, max] = type.levelRange;
    if (type.boss || max <= min) return min;
    const scene = getScene();
    const entry = scene?.entry || { x: 100, y: 100 };
    const span = Math.max(scene?.w || 1000, scene?.h || 1000) * 0.8;
    const t = clamp(Math.hypot(x - entry.x, y - entry.y) / span, 0, 1);
    return Math.round(min + (max - min) * t);
  }

  /** Bir sahnenin yaratıklarını (ve bossunu) bir kez üretir. */
  spawnSceneMonsters(sceneId = this.sceneId) {
    const scene = SCENES[sceneId];
    if (!scene || scene.dungeon) return;
    if (this.sceneSpawned?.has(sceneId)) return;
    if (this.monsters.some((monster) => monster.sceneId === sceneId)) return;
    const area = { x: 90, y: 90, w: MAP.w - 180, h: MAP.h - 180 };
    const danger = scene.danger ?? 1;

    for (const spawn of scene.spawns || []) {
      const type = MONSTER_TYPES[spawn.type];
      if (!type) continue;
      for (let i = 0; i < spawn.count; i += 1) {
        const point = findFreeSpot(area, 22);
        const level = this.sceneLevelFor(type, point.x, point.y);
        // Gece avı: karanlıkta nadir av şansı artar, ganimeti de büyür.
        const night = this.hour >= 20 || this.hour < 5;
        const elite = danger > 1.2 && chance(night ? 0.11 : 0.06);
        const monster = createMonster(spawn.type, level, point.x, point.y, { danger, area, elite });
        if (!monster) continue;
        monster.sceneId = sceneId;
        if (elite && night) {
          monster.nightElite = true;
          monster.goldMult *= 1.25;
        }
        this.monsters.push(monster);
      }
    }

    // Av alanları: kendi yaratıkları, kendi düşüş karakteri ve hızlı yenilenme.
    for (const spot of spotsFor(sceneId)) {
      for (const entry of spot.spawns || []) {
        const type = MONSTER_TYPES[entry.type];
        if (!type) continue;
        for (let i = 0; i < entry.count; i += 1) {
          const angle = rand(0, Math.PI * 2);
          const distance = Math.sqrt(Math.random()) * spot.radius * 0.7;
          const px = clamp(spot.x + Math.cos(angle) * distance, 40, MAP.w - 40);
          const py = clamp(spot.y + Math.sin(angle) * distance, 40, MAP.h - 40);
          const point = nearestFreePoint(px, py, 12, 110) || { x: px, y: py };
          const level = randInt(spot.level[0], spot.level[1]);
          const area = {
            x: spot.x - spot.radius, y: spot.y - spot.radius,
            w: spot.radius * 2, h: spot.radius * 2,
            respawn: [6, 11],
          };
          const monster = createMonster(entry.type, level, point.x, point.y, { danger, area });
          if (!monster) continue;
          monster.sceneId = sceneId;
          monster.spotId = spot.id;
          monster.goldMult *= spot.goldMult || 1;
          this.monsters.push(monster);
        }
      }
    }

    if (scene.boss && !isBossDead(this.player, scene.boss.id)) {
      const portal = PORTALS.find((entry) => entry.requires?.boss === scene.boss.id);
      const monster = createMonster(scene.boss.type, scene.boss.level, scene.boss.x, scene.boss.y, {
        danger,
        area: { x: scene.boss.x - 260, y: scene.boss.y - 240, w: 520, h: 420 },
      });
      if (monster) {
        monster.bossId = scene.boss.id;
        monster.gateId = portal ? portal.id : null;
        monster.homeX = scene.boss.x;
        monster.homeY = scene.boss.y;
        monster.sceneId = sceneId;
        this.monsters.push(monster);
      }
    }
    this.sceneSpawned.add(sceneId);
  }

  /** Slot boss'u alanın merkezinde çağırır. Aynı anda tek boss yaşar. */
  spawnSlotBoss(spot, options = {}) {
    if (!spot || !this.player) return null;
    const scene = SCENES[spot.scene];
    if (!scene) return null;
    const existing = this.monsters.find((monster) => !monster.dead && monster.slotBossSpotId === spot.id);
    if (existing) {
      if (!options.silent) this.ui.toast(`${existing.name} zaten alanda.`, 'warn');
      return existing;
    }
    const def = slotBossFor(spot);
    if (!def) return null;
    const level = clamp(def.level + (options.summoned ? 1 : 0), 1, 60);
    const area = { x: spot.x - spot.radius, y: spot.y - spot.radius, w: spot.radius * 2, h: spot.radius * 2 };
    const monster = createMonster(def.type, level, spot.x, spot.y, { danger: scene.danger || 1, area });
    if (!monster) return null;
    monster.name = def.name;
    monster.slotBoss = true;
    monster.slotBossSpotId = spot.id;
    monster.boss = true;
    monster.revealed = true;
    monster.sceneId = spot.scene;
    monster.homeX = spot.x;
    monster.homeY = spot.y;
    monster.maxHp = Math.round(monster.maxHp * 1.65);
    monster.hp = monster.maxHp;
    monster.attack = Math.round(monster.attack * 1.12);
    monster.xp = Math.round(monster.xp * 3.2);
    monster.radius = Math.round(monster.radius * 1.12);
    monster.color = def.color || monster.color;
    monster.accent = def.accent || monster.accent;
    monster.aggroUntil = this.time + 30;
    monster.title = def.pattern;
    this.monsters.push(monster);
    this.chat.system(`[Av] ${spot.name} — ${def.name} ortaya çıktı! ${def.pattern}.`);
    this.ui.toast(`${def.name} alanda! (${spot.name})`, 'legendary');
    this.addFx({ type: 'nova', x: spot.x, y: spot.y, radius: spot.radius * 0.8, color: def.color || '#fbbf24', life: 1.1 });
    playSfx('level');
    return monster;
  }

  /** Av günlüğünden uzaktan çağrı: geç oyun altın kapısı. */
  summonSlotBoss(spotId) {
    const player = this.player;
    const spot = HUNT_SPOT_BY_ID[spotId];
    if (!player || !spot) return { ok: false, message: 'Av alanı bulunamadı.' };
    const state = spotState(player.progress, spot.id);
    if (!state.seen) return { ok: false, message: 'Önce alanı keşfet.' };
    if (this.monsters.some((monster) => !monster.dead && monster.slotBossSpotId === spot.id)) {
      return { ok: false, message: 'Bu alanın boss\'u zaten yaşıyor.' };
    }
    const cost = slotBossSummonCost(spot);
    if (player.gold < cost) return { ok: false, message: `Çağrı için ${fmt(cost)} altın gerekli.` };
    player.gold -= cost;
    player.progress.spots[spot.id] = { ...state, nextBossAt: state.kills + 8 };
    const boss = this.spawnSlotBoss(spot, { summoned: true });
    if (!boss) {
      player.gold += cost;
      return { ok: false, message: 'Boss çağrılamadı.' };
    }
    this.ui.toast(`Çağrı yapıldı (-${fmt(cost)} altın): ${spot.name} alanına git.`, 'warn');
    this.hud.refresh();
    this.save();
    return { ok: true, cost, spot, boss };
  }

  onSlotBossKill(monster) {
    const player = this.player;
    const spot = HUNT_SPOT_BY_ID[monster.slotBossSpotId];
    if (!player || !spot) return;
    const result = recordSlotBossKill(player.progress, spot.id);
    const bonusGold = Math.round(400 + monster.level * 55);
    this.addGold(bonusGold);
    this.addFloatingText(monster.x, monster.y - 60, `+${bonusGold} altın`, '#fbbf24', false);
    const item = makeSpotItem(spot, Math.max(3, monster.level));
    if (item) {
      item.sourceName = spot.name;
      if (this.receiveItem(item)) {
        this.ui.toast(`Slot boss ödülü: ${item.name}!`, 'legendary');
        this.chat.loot(`${player.name} — ${spot.name} boss'u ${item.name} düşürdü!`);
      } else {
        this.addGold(Math.round((item.value || 100) * 0.5));
        this.ui.toast('Çanta dolu: özel eşya altına çevrildi.', 'warn');
      }
    }
    const titles = { 1: 'Nişanlı Avcı', 5: 'İz Sürücü', 10: 'Kıdemli Avcı', 15: 'Efsane Avcı', 21: 'Av Ustası' };
    if (result.milestone && titles[result.milestone]) {
      if (addTitle(player, titles[result.milestone])) {
        this.ui.toast(`Koleksiyon unvanı: ${titles[result.milestone]}`, 'legendary');
        this.chat.system(`[Av] ${uniqueBossCount(player.progress)}/${HUNT_SPOTS.length} slot boss'u tamamlandı — ${titles[result.milestone]} unvanı kazanıldı.`);
      }
    }
    recalcStats(player);
    this.contracts?.onBoss?.();
    this.dailies.bump('event', 1);
    this.hud.refresh();
    this.huntUI?.refresh();
    this.save();
  }

  /**
   * Sahne geçişi. Portallar, yol taşları ve zindan çıkışları buradan geçer.
   * Yeni sahnenin dekorları/çarpışması yüklenir; başka haritalar görünmez.
   */
  goToScene(sceneId, position = null, options = {}) {
    const scene = SCENES[sceneId];
    if (!scene) return false;
    if (this.lairs?.run && sceneId !== 'lair') this.lairs.abandon();
    if (this.dungeon?.run && sceneId !== 'krypt' && sceneId !== 'sanctum') {
      this.dungeon.abandon();
    }
    this.sceneId = sceneId;
    setScene(sceneId);
    setMusicMood(sceneId);
    // Oyuncu menüsü ve açık takas sahne değişiminde kapanır.
    this.playerMenu?.close();
    this.tradeUI?.close();
    this.applyGateStates();
    playSfx('portal');

    const player = this.player;
    if (player) {
      const point = position || scene.entry;
      const safe = nearestFreePoint(
        clamp(point.x, 40, MAP.w - 40),
        clamp(point.y, 40, MAP.h - 40),
        14, 360,
      );
      player.x = safe.x;
      player.y = safe.y;
      player.moveTarget = null;
      player.target = null;
      player.vx = 0;
      player.vy = 0;
      this.spawnSceneMonsters(sceneId);
      this.lairs?.ensureEntrances(sceneId);
      for (const bot of this.party?.members() || []) {
        bot.sceneId = sceneId;
        bot.x = clamp(player.x + rand(-90, 90), 60, MAP.w - 60);
        bot.y = clamp(player.y + rand(-90, 90), 60, MAP.h - 60);
      }
    }

    // Önceki haritanın tehlike alanları ve efektleri yeni sahneye taşınmaz.
    this.hazards = [];
    this.fx = [];
    this.floatingTexts = [];
    this.lastRegion = null;
    this.lastSubRegion = null;
    this.updateCamera();
    this.ui?.showZone(scene.name);
    if (scene.boss && this.player && !isBossDead(this.player, scene.boss.id)) {
      this.chat.system(`[Harita] ${scene.name}: haritanın sonundaki ${scene.boss.title} yenilmeden bir sonraki geçit açılmaz.`);
    }
    this.expeditions?.announce(sceneId);
    this.journalUI?.refresh();
    this.dungeonUI?.refresh();
    this.travelUI?.refresh?.();
    // Geliştirici sahne atlaması kayda yazılmaz.
    if (!options.skipSave) this.save();
    return true;
  }

  respawnMonster(monster) {
    if (monster.runId) {
      monster.dead = true;
      monster.respawnTimer = Infinity;
      return;
    }
    if (monster.bossId) {
      if (isBossDead(this.player, monster.bossId)) {
        monster.dead = true;
        monster.respawnTimer = Infinity;
        return;
      }
      monster.x = monster.homeX;
      monster.y = monster.homeY;
      monster.hp = monster.maxHp;
      monster.dead = false;
      monster.dots = [];
      monster.status = {};
      monster.windup = null;
      monster.enraged = false;
      monster.attackCd = rand(0.4, 1.1);
      monster.aggroUntil = 0;
      return;
    }
    const area = monster.area;
    const point = area ? findFreeSpot(area, 20) : { x: monster.homeX, y: monster.homeY };
    monster.x = point.x;
    monster.y = point.y;
    monster.homeX = point.x;
    monster.homeY = point.y;
    monster.hp = monster.maxHp;
    monster.dead = false;
    monster.dots = [];
    monster.status = {};
    monster.windup = null;
    monster.enraged = false;
    monster.slowUntil = 0;
    monster.aggroUntil = 0;
    monster.attackCd = rand(0.4, 1.1);
    monster.hitFlash = 0;
    monster.respawnTimer = 0;
  }

  addFx(fx) {
    // Düşük efekt modu: sahne okunabilirliğini bozmayan parçacıkları atlar.
    if (setting('lowFx') && ['dust', 'sparks', 'rain'].includes(fx.type)) return;
    const life = fx.life ?? 0.3;
    // Efektler oluşturuldukları sahneye bağlıdır. Boss gibi arka planda
    // çalışan sistemler kendi sahnesini açıkça geçmezse kasabaya sızabilir;
    // render tarafı bu etiketi zorunlu tutar.
    const sceneId = fx.sceneId || this.sceneId;
    // Kıvılcım tavanı (PLAN-VISUAL adım 7): aynı sahnede 16'dan fazlası birikmesin.
    if (fx.type === 'sparks') {
      let live = 0;
      for (const item of this.fx) if (item.type === 'sparks' && item.sceneId === sceneId) live += 1;
      if (live >= SPARK_CAP) return;
    }
    this.fx.push({ maxLife: life, ...fx, sceneId, life, maxLife: fx.maxLife ?? life });
    const cap = setting('lowFx') ? 70 : 160;
    if (this.fx.length > cap) this.fx.splice(0, this.fx.length - cap);
  }

  addProjectile(fromX, fromY, toX, toY, type, color) {
    this.addFx({ type, fromX, fromY, toX, toY, color, life: 0.24, maxLife: 0.24 });
  }

  addFloatingText(x, y, text, color, crit = false, sceneId = null) {
    this.floatingTexts.push({
      x: x + rand(-6, 6),
      y,
      text,
      color,
      crit,
      sceneId: sceneId || this.sceneId,
      life: 1.0,
      maxLife: 1.0,
      vy: crit ? -46 : -32,
    });
    if (this.floatingTexts.length > 40) this.floatingTexts.shift();
  }

  /**
   * Hasar sayısı: aynı hedefe kısa sürede gelen vuruşlar tek yazıda birikir
   * (`432 ×7`). Sayı her vuruşta toplandığı için okunan değer toplam hasardır;
   * hasar hesabı değişmez, yalnızca gösterim sadeleşir.
   */
  addDamageText(monster, amount, options = {}) {
    const crit = !!options.crit;
    return stackDamageText(this.floatingTexts, {
      key: monster.id || `m${Math.round(monster.x)},${Math.round(monster.y)}`,
      amount,
      crit,
      color: crit ? '#fde047' : '#f8fafc',
      x: monster.x + rand(-6, 6),
      y: monster.y - monster.radius * 2.2,
      sceneId: this.sceneId,
    });
  }

  updateCamera(dt = 0) {
    const { camera, player } = this;
    if (!player) return;
    const maxX = Math.max(0, MAP.w - camera.w);
    const maxY = Math.max(0, MAP.h - camera.h);
    // Bakış yönüne doğru hafif öne bakış; durunca yavaşça merkeze döner.
    const lookX = clamp((player.vx || 0) * 0.2, -64, 64);
    const lookY = clamp((player.vy || 0) * 0.16, -46, 46);
    if (!dt || !this.camReady) {
      this.camLook.x = lookX;
      this.camLook.y = lookY;
      camera.x = clamp(player.x + lookX - camera.w / 2, 0, maxX);
      camera.y = clamp(player.y + lookY - camera.h / 2, 0, maxY);
      this.camReady = true;
      return;
    }
    const lookK = 1 - Math.exp(-dt / 0.3);
    this.camLook.x += (lookX - this.camLook.x) * lookK;
    this.camLook.y += (lookY - this.camLook.y) * lookK;
    const targetX = clamp(player.x + this.camLook.x - camera.w / 2, 0, maxX);
    const targetY = clamp(player.y + this.camLook.y - camera.h / 2, 0, maxY);
    const followK = 1 - Math.exp(-dt / 0.11);
    camera.x += (targetX - camera.x) * followK;
    camera.y += (targetY - camera.y) * followK;
  }

  currentRegion() {
    return this.sceneId || 'town';
  }

  currentZone() {
    return ZONES[this.sceneId] || null;
  }

  // ---------- Girdi ----------
  onCanvasClick(event) {
    if (!this.player || this.player.dead) return;
    if (event.button === 2) {
      this.onCanvasRightClick(event);
      return;
    }
    this.playerMenu?.close();
    const rect = this.canvas.getBoundingClientRect();
    const worldX = (event.clientX - rect.left) * (this.camera.w / rect.width) + this.camera.x;
    const worldY = (event.clientY - rect.top) * (this.camera.h / rect.height) + this.camera.y;

    for (const npc of NPCS) {
      if (dist(worldX, worldY, npc.x, npc.y) < 36) {
        this.player.target = null;
        this.interactNpc(npc);
        return;
      }
    }

    for (const entry of PORTALS) {
      if (dist(worldX, worldY, entry.x, entry.y) < entry.radius + 10) {
        this.player.target = null;
        this.useInteractable(entry);
        return;
      }
    }

    let clickedMonster = null;
    let best = Infinity;
    for (const monster of this.monsters) {
      if (monster.dead || !monster.revealed) continue;
      if (monster.sceneId && monster.sceneId !== this.sceneId) continue;
      const d = dist(worldX, worldY, monster.x, monster.y);
      if (d < monster.radius + 18 && d < best) {
        best = d;
        clickedMonster = monster;
      }
    }
    if (clickedMonster) {
      this.player.target = clickedMonster;
      this.player.moveTarget = null;
      this.moveMarker = { x: clickedMonster.x, y: clickedMonster.y, life: 0.5, maxLife: 0.5 };
      return;
    }

    this.player.target = null;
    const safePoint = nearestFreePoint(clamp(worldX, 30, MAP.w - 30), clamp(worldY, 30, MAP.h - 30), 14, 160);
    this.player.moveTarget = safePoint;
    this.moveMarker = { x: safePoint.x, y: safePoint.y, life: 0.6, maxLife: 0.6 };
  }

  /**
   * Sağ tık: imlecin altındaki oyuncuya ait hızlı menü.
   * Menüden özel mesaj, grup daveti veya takas açılır.
   */
  onCanvasRightClick(event) {
    if (!this.player || this.player.dead) return;
    const rect = this.canvas.getBoundingClientRect();
    const worldX = (event.clientX - rect.left) * (this.camera.w / rect.width) + this.camera.x;
    const worldY = (event.clientY - rect.top) * (this.camera.h / rect.height) + this.camera.y;
    let found = null;
    let best = 24;
    // Hem yerel botlar hem de gerçek çevrimiçi oyuncular hedeflenebilir.
    const candidates = [
      ...this.bots.bots,
      ...(this.net?.remotePlayers || []),
    ];
    for (const candidate of candidates) {
      if (candidate.state === 'dead') continue;
      if (candidate.sceneId && candidate.sceneId !== this.sceneId) continue;
      const d = dist(worldX, worldY, candidate.x, candidate.y - 24);
      if (d <= best) {
        best = d;
        found = candidate;
      }
    }
    if (!found) {
      this.playerMenu?.close();
      return;
    }
    this.playerMenu.open(found, event.clientX, event.clientY);
  }

  /** Av alanına ilk girişte adını keşfeder; düşüş tablosunu göstermez. */
  updateHuntSpots() {
    if (!this.player || this.time < (this.nextSpotCheck || 0)) return;
    this.nextSpotCheck = this.time + 0.6;
    const player = this.player;
    const spots = spotsFor(this.sceneId);
    if (!spots.length) return;
    if (!player.progress.spots) player.progress.spots = {};
    for (const spot of spots) {
      const state = spotState(player.progress, spot.id);
      if (state.seen) continue;
      if (dist(player.x, player.y, spot.x, spot.y) > spot.radius) continue;
      markSpotSeen(player.progress, spot.id);
      const boss = slotBossFor(spot);
      this.ui.toast(`Yeni av alanı keşfedildi: ${spot.name}`, 'good');
      this.chat.system(`[Keşif] ${spot.name} — burada ne bulacağını avlanarak öğren.${boss ? ` Alan boss'u: ${boss.name}.` : ''}`);
      this.addFx({ type: 'ring', x: spot.x, y: spot.y, radius: spot.radius, color: spot.color, life: 0.9 });
      this.dailies?.bump?.('discover', 1);
      this.save();
    }
  }

  nearestInteractable(maxDistance = 110) {
    const player = this.player;
    if (!player) return null;
    let best = null;
    let bestDist = maxDistance;
    for (const entry of PORTALS) {
      const d = dist(player.x, player.y, entry.x, entry.y);
      if (d < bestDist) { bestDist = d; best = entry; }
    }
    return best;
  }

  useInteractable(entry) {
    const player = this.player;
    if (!player || !entry) return;
    const d = dist(player.x, player.y, entry.x, entry.y);
    if (d > entry.radius + 70) {
      player.moveTarget = { x: entry.x, y: entry.y + 46, interactId: entry.id };
      return;
    }
    player.moveTarget = null;

    if (entry.kind === 'lair') {
      this.lairs.enter(entry);
      return;
    }
    if (entry.kind === 'lairExit') {
      this.lairs.exit();
      return;
    }
    if (entry.kind === 'dungeon') {
      // Portal artık yalnızca kısayol: asıl akış açılır pencereden doğrudan giriş.
      this.dungeonUI.open();
      this.ui.toast('Zindan seçimi açıldı — kat, risk ve modu seç.', 'good');
      return;
    }
    if (entry.kind === 'waystone') {
      this.useWaystone(entry);
      return;
    }
    if (entry.kind === 'portal') {
      // Dünya bossu kapısı yalnızca 10 dakikalık duyuru penceresinde ve savaş
      // sırasında açıktır; boş arenaya yanlışlıkla giriş engellenir.
      if (entry.event === 'worldboss' && !this.worldBoss?.isEventWindow()) {
        const info = this.worldBoss?.nextSpawnInfo();
        const minutes = info ? Math.max(1, Math.ceil(info.ms / 60000)) : 0;
        this.ui.toast(`Kıyamet Kapısı mühürlü — boss ${info?.label || ''} (${minutes} dk).`, 'warn');
        this.chat.system(`[Dünya Bossu] Kapı mühürlü. Etkinlik ${info?.label || ''} saatinde başlıyor; 10 dakika önce açılır.`);
        return;
      }
      if (!isPortalOpen(entry)) {
        const hint = entry.requires?.label || 'Bu geçit mühürlü.';
        this.ui.toast(`Geçit mühürlü: ${hint}.`, 'warn');
        this.chat.system(`[Geçit] ${entry.name} mühürlü — ${hint}.`);
        return;
      }
      this.goToScene(entry.target.scene, { x: entry.target.x, y: entry.target.y });
      this.chat.system(`[Harita] ${getScene()?.name || 'Yeni bölge'} bölgesine geçtin.`);
    }
  }

  /** Yol taşını etkinleştirir; seyahat ağına ekler. */
  useWaystone(entry) {
    const player = this.player;
    const sceneId = this.sceneId;
    if (isUnlocked(player, sceneId)) {
      this.travelUI.open();
      return;
    }
    if (unlockWaystone(player, sceneId)) {
      this.addFx({ type: 'nova', x: entry.x, y: entry.y, radius: 120, color: '#7dd3fc', life: 0.9 });
      this.ui.toast(`${entry.name} etkinleşti! T ile seyahat edebilirsin.`, 'legendary');
      this.chat.system(`[Yol Taşı] ${entry.name} açıldı. T tuşu ile haritalar arası seyahat et.`);
      this.contracts.onWaystone();
      this.travelUI?.refresh?.();
      this.save();
    }
  }

  /** Space: en yakın rakibi hedef al ve uygunsa vur. */
  autoTarget() {
    const player = this.player;
    if (!player || player.dead) return;
    if (this.time < this.autoTargetAt) return;
    this.autoTargetAt = this.time + 0.3;

    const target = this.nearestMonster(680);
    if (!target) {
      this.ui.toast('Yakında rakip yok.', 'warn');
      return;
    }
    player.target = target;
    player.moveTarget = null;
    this.addFx({ type: 'nova', x: target.x, y: target.y, radius: target.radius + 16, color: '#fde047', life: 0.4 });
    const d = dist(player.x, player.y, target.x, target.y);
    const reach = player.stats.range + target.radius - 2;
    if (d <= reach) {
      if (player.attackCd <= 0) {
        player.attackCd = player.stats.attackInterval;
        player.attackAnim = 0.18;
        this.hitMonster(target, 1);
      }
      this.ui.toast(`${target.name} hedefte!`, 'good');
    } else {
      this.ui.toast(`${target.name} hedef alındı — yaklaşıyorsun.`, 'warn');
    }
  }

  interact() {
    const player = this.player;
    if (!player || player.dead) return;
    if (this.dungeon.active) {
      this.dungeonUI.open();
      return;
    }

    if (this.exploration.nearest) {
      this.exploration.discoverNearest();
      return;
    }
    if (this.events.tryInteract()) return;

    const entry = this.nearestInteractable(120);
    if (entry) {
      this.useInteractable(entry);
      return;
    }
    let npc = null;
    let best = 110;
    for (const candidate of NPCS) {
      const d = dist(player.x, player.y, candidate.x, candidate.y);
      if (d < best) { best = d; npc = candidate; }
    }
    if (npc) {
      this.interactNpc(npc);
      return;
    }
    // krater toplama
    for (const event of this.events.active) {
      if (event.kind !== 'meteor') continue;
      if (dist(player.x, player.y, event.x, event.y) <= event.radius) {
        this.events.tryInteract();
        return;
      }
    }
    this.ui.toast('Yakında etkileşim yok.', 'warn');
  }

  cycleTarget() {
    const player = this.player;
    if (!player) return;
    const candidates = this.monsters
      .filter((monster) => !monster.dead && monster.revealed
        && (!monster.sceneId || monster.sceneId === this.sceneId)
        && dist(player.x, player.y, monster.x, monster.y) < 620)
      .sort((a, b) => dist(player.x, player.y, a.x, a.y) - dist(player.x, player.y, b.x, b.y));
    if (!candidates.length) {
      player.target = null;
      return;
    }
    const index = candidates.indexOf(player.target);
    player.target = candidates[(index + 1) % candidates.length];
    this.addFx({ type: 'nova', x: player.target.x, y: player.target.y, radius: player.target.radius + 16, color: '#7dd3fc', life: 0.35 });
  }

  interactNpc(npc) {
    const player = this.player;
    if (!player) return;
    const d = dist(player.x, player.y, npc.x, npc.y);
    if (d > 96) {
      player.moveTarget = { x: npc.x, y: npc.y + 36, npcId: npc.id };
      return;
    }
    player.moveTarget = null;
    if (npc.role === 'market') {
      this.marketUI.open('buy');
    } else if (npc.role === 'potion') {
      this.potionShopUI.open();
    } else if (npc.role === 'rest') {
      this.ui.toast('Ateşin yanında durursan canın ve manan hızla yenilenir.', 'good');
    } else if (npc.role === 'forge') {
      this.forgeUI.open();
      onForgeEggs(this);
    } else if (npc.role === 'journal') {
      this.journalUI.toggle();
    } else if (npc.role === 'junk') {
      this.sellJunk();
    } else if (npc.role === 'armor' || npc.role === 'weapon') {
      this.equipmentShopUI.open(npc.role);
    } else if (npc.role === 'bless') {
      this.collectionUI.open('bless');
    }
  }

  /** Eskici: çantadaki sıradan (çöp) eşyaları hemen altına çevirir. */
  sellJunk() {
    const player = this.player;
    if (!player) return;
    // Taşlı/geliştirilmiş/efsunlu eşya hurda değildir: Vasil onlara dokunmaz
    // (sökülen taş geri gelmediği için taşlar da korunur).
    const protectedJunk = (item) => !!junkProtection(item, { keepRare: false, keepUpgrades: true });
    const commons = player.inventory.filter((item) => item && item.rarity === 'common' && !item.unique);
    const junk = commons.filter((item) => !protectedJunk(item));
    const kept = commons.length - junk.length;
    if (!junk.length) {
      this.ui.toast(kept
        ? `${kept} taşlı/geliştirilmiş çöp eşyan var; Vasil onlara dokunmaz.`
        : 'Satılacak çöp eşyan yok. Av alanlarından toplayabilirsin.', 'warn');
      return;
    }
    let total = 0;
    for (const item of junk) {
      total += Math.max(2, Math.round((item.value || 10) * 0.55));
    }
    player.inventory = player.inventory.filter((item) => !junk.includes(item));
    this.addGold(total);
    playSfx('coin');
    const keptText = kept ? ` ${kept} değerli eşya korundu.` : '';
    this.ui.toast(`${junk.length} çöp eşya satıldı: +${fmt(total)} altın.${keptText}`, 'good');
    this.chat.system(`Eskici Vasil: "${junk.length} parça hurda, ${fmt(total)} altın. Yine beklerim."`);
    this.hud.refresh();
    this.inventoryUI.render();
    this.save();
  }

  openForge() {
    const player = this.player;
    if (!player) return;
    guideEvent(player, 'forge');
    trackWeekly(player, 'forge', 0);
    const smith = NPCS.find((npc) => npc.role === 'forge');
    if (!smith) return;
    const d = dist(player.x, player.y, smith.x, smith.y);
    if (d > 150) {
      this.ui.toast('Demirci Oğuz kasabanın doğusunda, atölyesine git.', 'warn');
      return;
    }
    this.forgeUI.open();
    onForgeEggs(this);
  }

  /** İksir fiyatı seviyeyle artar: erken oyun ucuz, geç oyun gerçek bir sarnıç. */
  potionPrice() {
    return 25 + Math.max(0, (this.player?.level || 1) - 1) * 2;
  }

  buyPotion() {
    return this.buyPotions(1);
  }

  /**
   * Toplu iksir alımı. İstenen sayı; boş yuva, kese ve çanta tavanıyla
   * sınırlanır. Birim fiyat değişmez — toplu alım yalnızca tıklamayı azaltır.
   */
  buyPotions(count = 1) {
    const player = this.player;
    if (!player) return 0;
    const plan = planPotionPurchase(player, this.potionPrice(), count, POTION_STOCK_MAX);
    const { bought, cost, total } = plan;
    if (plan.reason === 'full') {
      this.ui.toast('İksir stoğun dolu.', 'warn');
      return 0;
    }
    if (bought <= 0) {
      this.ui.toast(`Yeterli altının yok (${cost} altın).`, 'bad');
      return 0;
    }
    player.gold -= total;
    player.potions += bought;
    playSfx('coin');
    this.ui.toast(`${bought} iksir alındı (-${total} altın).`, 'good');
    if (plan.reason === 'space') this.ui.toast('Çanta doldu: kalan iksirler alınmadı.', 'warn');
    if (plan.reason === 'gold') this.ui.toast('Kese yetmedi: kalan iksirler alınmadı.', 'warn');
    this.chat.system(`İksirci Leyla: "${bought} iksir, ${total} altın. Bol şans, maceracı."`);
    this.hud.refresh();
    if (this.potionShopUI?.isOpen()) this.potionShopUI.render();
    this.save();
    return bought;
  }

  usePotion() {
    const player = this.player;
    if (!player || player.dead) return;
    if (player.potionCd > 0) {
      this.ui.toast(`İksir bekleme süresi: ${Math.ceil(player.potionCd)} sn.`, 'warn');
      return;
    }
    if (player.potions <= 0) {
      this.ui.toast('İksirin yok. İksirci Leyla\'dan satın alabilirsin.', 'warn');
      return;
    }
    player.potions -= 1;
    player.potionCd = POTION_COOLDOWN;
    playSfx('potion');
    const healed = this.healPlayer(player.stats.maxHp * 0.38);
    player.mana = Math.min(player.stats.maxMana, player.mana + player.stats.maxMana * 0.28);
    this.ui.toast(`İksir içildi (+${healed} can).`, 'good');
    this.hud.refresh();
    this.save();
  }

  /** Gecikmeli etki: yeteneklerin çok aşamalı görselleri için zamanlayıcı. */
  afterDelay(seconds, fn) {
    // Gecikmeli vuruşlar da yeteneğin derece/evrim çarpanını taşır.
    this.timed.push({
      at: this.time + Math.max(0, seconds),
      fn,
      power: this.player?.skillPower || 1,
    });
  }

  processTimed() {
    if (!this.timed.length) return;
    const list = this.timed;
    let hasDue = false;
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].at <= this.time) { hasDue = true; break; }
    }
    if (!hasDue) return;
    // Yerinde ayıklama: savaşın ortasında her yetenekte iki dizi kopyalanmasın.
    const due = this.timedDue || (this.timedDue = []);
    due.length = 0;
    let keep = 0;
    for (let i = 0; i < list.length; i += 1) {
      const entry = list[i];
      if (entry.at <= this.time) due.push(entry);
      else {
        list[keep] = entry;
        keep += 1;
      }
    }
    list.length = keep;
    for (const entry of due) {
      const previous = this.player?.skillPower;
      if (this.player) this.player.skillPower = entry.power || 1;
      try {
        entry.fn();
      } catch (error) {
        console.warn('Yetenek etkisi çalıştırılamadı:', error);
      } finally {
        if (this.player) this.player.skillPower = previous || 1;
      }
    }
  }

  castAbility(index) {
    const player = this.player;
    const ability = player ? activeSkillForSlot(player, index) : null;
    const ready = ability && !player.dead
      && (player.cooldowns[index] || 0) <= 0
      && player.mana >= ability.mana;
    if (ready) {
      // Yetenek, kilidi dolmuş savuruşu keser; kilit dolmadan basılırsa savuruş
      // iskeleti tamamlanır (iptal ancak "vuruş sonrası" penceresinde).
      cancelSwing(player);
      playSfx('ability');
    }
    castClassAbility(this, index);
  }

  nearestMonster(maxDistance = 420) {
    let best = null;
    let bestDist = maxDistance;
    for (const monster of this.monsters) {
      if (monster.dead || !monster.revealed) continue;
      if (monster.sceneId && monster.sceneId !== this.sceneId) continue;
      const d = dist(this.player.x, this.player.y, monster.x, monster.y);
      if (d < bestDist) {
        bestDist = d;
        best = monster;
      }
    }
    return best;
  }

  monstersInRadius(x, y, radius) {
    return this.monsters.filter((monster) => !monster.dead
      && (!monster.sceneId || monster.sceneId === this.sceneId)
      && dist(x, y, monster.x, monster.y) <= radius);
  }

  // ---------- Ekipman / envanter ----------
  equipItem(item) {
    const player = this.player;
    if (!player || !item) return { ok: false, message: 'Eşya bulunamadı.' };
    const index = player.inventory.findIndex((entry) => entry.id === item.id);
    if (index === -1) return { ok: false, message: 'Eşya çantanda değil.' };
    const allowed = canEquip(player, item);
    if (!allowed.ok) return { ok: false, message: allowed.reason || 'Bu eşyayı kuşanamazsın.' };

    player.inventory.splice(index, 1);
    const previous = player.equipment[item.slot] || null;
    player.equipment[item.slot] = item;
    if (previous) player.inventory.push(previous);
    recalcStats(player);
    this.chat.system(`${item.name} kuşanıldı.`);
    this.ui.toast(`${item.name} kuşanıldı.`, 'good');
    this.hud.refresh();
    this.inventoryUI.render();
    this.save();
    return { ok: true };
  }

  unequip(slot) {
    const player = this.player;
    if (!player) return { ok: false, message: 'Karakter bulunamadı.' };
    const item = player.equipment[slot];
    if (!item) return { ok: false, message: 'Bu slot boş.' };
    if (player.inventory.length >= INVENTORY_SIZE) return { ok: false, message: 'Çantan dolu.' };
    player.equipment[slot] = null;
    player.inventory.push(item);
    recalcStats(player);
    this.hud.refresh();
    this.inventoryUI.render();
    this.save();
    return { ok: true };
  }

  receiveItem(item) {
    const player = this.player;
    if (!player) return false;
    // Otomatik çöp satışı: eşik altı eşya çantaya girmeden altına döner.
    if (shouldAutoSell(player, item)) {
      this.addGold(junkGold(item));
      this.autoSold = (this.autoSold || 0) + 1;
      this.noteEvent('loot');
      return true;
    }
    if (!addItem(player, item)) {
      // Çanta dolu: eşya kaybolmaz, eskici değerinden altına dönüşür.
      const gold = Math.max(1, junkGold(item));
      this.addGold(gold);
      this.ui.toast(`Çanta dolu: ${item.name} ${fmt(gold)} altına dönüştü.`, 'warn');
      this.noteEvent('loot');
      return true;
    }
    this.inventoryUI.render();
    const codexGain = markItem(player, item);
    if (codexGain.isNew) this.codexFeedback(codexGain);
    this.noteEvent('loot');
    return true;
  }

  /** Rehber + haftalık sayaçlarını tek yerden besler. */
  noteEvent(kind, amount = 1) {
    const player = this.player;
    if (!player) return;
    guideEvent(player, kind, amount);
    const weeklyKind = kind === 'kills' ? 'slay' : kind;
    if (['slay', 'boss', 'dungeon', 'loot', 'forge'].includes(weeklyKind)) {
      trackWeekly(player, weeklyKind, kind === 'loot' ? 1 : amount);
    }
    this.hud?.refreshGuide?.();
  }

  /** Kodeks kaydı ve eşik ödüllerini bildirir. */
  codexFeedback(codexGain, monster = null) {
    const label = monster?.baseName || 'Yeni kayıt';
    this.ui.toast(`Kodeks: ${label} eklendi`, 'good');
    for (const reward of codexGain.rewards || []) {
      this.ui.toast(`Kodeks ödülü: +${reward.gold} altın${reward.title ? ` · “${reward.title}”` : ''}`, 'legendary');
    }
    if (codexGain.rewards?.length) {
      playSfx('quest');
      this.save?.();
    }
  }

  /** Dokunmatik "saldır" düğmesi: en yakın canavarı hedef yapar. */
  touchAttackNearest() {
    const player = this.player;
    if (!player) return;
    let best = null;
    let bestDist = 560;
    for (const monster of this.monsters) {
      if (monster.dead) continue;
      if (monster.sceneId && monster.sceneId !== this.sceneId) continue;
      const distance = dist(player.x, player.y, monster.x, monster.y);
      if (distance < bestDist) {
        bestDist = distance;
        best = monster;
      }
    }
    if (best) {
      player.target = best;
      player.moveTarget = null;
    }
  }

  /** Dokunmatik "etkileşim" düğmesi: en yakın kapı/taş/NPC. */
  interactNearest() {
    const player = this.player;
    if (!player) return false;
    const entry = this.nearestInteractable?.(150);
    if (entry) {
      this.useInteractable(entry);
      return true;
    }
    const npc = NPCS.find((item) => dist(player.x, player.y, item.x, item.y) < 100);
    if (npc) {
      this.interactNpc(npc);
      return true;
    }
    return false;
  }

  // ---------- Savaş ----------
  /**
   * Şu anda basılı tutulan yön (WASD veya oklar). Kombo açılışı bunu okur:
   * yön yoksa zincir nötr "Düz Kesik" ile başlar, yön varsa o yöne özel
   * açılış (saplama / süpürme / geri çekilme) oynar. Yalnızca görsel katman.
   */
  attackInput() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x === 0 && y === 0) return null;
    return { x, y };
  }

  critChance() {
    const player = this.player;
    let crit = player.stats.crit;
    if (player.buffs.windUntil > this.time) crit += player.buffs.critBonus || 0;
    if (player.buffs.focusUntil > this.time) crit += player.buffs.focusBonus || 0;
    // Mükemmel kaçınma penceresi: atılmayla sıyrılan vuruş kısa bir fırsat açar.
    if ((player.buffs.perfectUntil || 0) > this.time) crit += player.buffs.perfectBonus || 0;
    return Math.min(90, crit);
  }

  refreshCombo() {
    if (this.time > this.combo.until) {
      this.combo.stacks = 0;
      // Pencere kapanınca zincir baştan başlar: adım göstergesi bayatlamaz.
      if (this.player) {
        this.player.comboStep = 0;
        this.player.strikeCount = 0;
      }
    }
    if (this.time > this.streak.until) this.streak.count = 0;
  }

  addCombo() {
    this.combo.stacks = Math.min(5, this.combo.stacks + 1);
    this.combo.until = this.time + 5;
  }

  addStreak() {
    const nowReset = this.time > this.streak.until;
    if (nowReset) this.streakMilestones.clear();
    this.streak.count = nowReset ? 1 : this.streak.count + 1;
    this.streak.until = this.time + 6;
    this.streak.best = Math.max(this.streak.best || 0, this.streak.count);
    if (this.player) setStatMax(this.player, 'bestStreak', this.streak.count);
    this.dailies.setMax('streak', this.streak.count);
    this.checkStreakMilestones();
  }

  /** Seri kilometre taşları: 10/25/50/100 ardışık av ödüllendirilir. */
  checkStreakMilestones() {
    const milestones = [10, 25, 50, 100];
    const player = this.player;
    if (!player) return;
    for (let i = 0; i < milestones.length; i += 1) {
      const need = milestones[i];
      if (this.streak.count < need || this.streakMilestones.has(need)) continue;
      this.streakMilestones.add(need);
      const gold = Math.round((140 + player.level * 14) * (i + 1));
      this.addGold(gold);
      const healed = Math.round(player.stats.maxHp * 0.08);
      player.hp = Math.min(player.stats.maxHp, player.hp + healed);
      this.chat.system(`[Seri] ${need} ardışık av! +${gold} altın, +${healed} can.`);
      this.ui.toast(`${need} seri — +${gold} altın, +${healed} can`, 'legendary');
      this.addFloatingText(player.x, player.y - 70, `${need} SERİ!`, '#fbbf24', true);
      this.addFx({ type: 'nova', x: player.x, y: player.y - 20, radius: 110, color: '#fbbf24', life: 0.7 });
      this.hud?.refresh?.();
    }
  }

  hitMonster(monster, power = 1, options = {}) {
    const player = this.player;
    if (!player || !monster || monster.dead) return null;
    if (monster.sceneId && monster.sceneId !== this.sceneId) return null;
    // Zamanlama: önceki savuruşun bitişine yakın basılan temel vuruş "temiz".
    // Hasarı değiştirmez; yalnızca geri bildirimi (vurgu, iz) seçer.
    const perfectSwing = power === 1 && perfectTiming(this.time, player.swingEndsAt);
    // Yetenekler ve noFx vuruşlar önceki kombo adımının animasyonunu miras almaz.
    player.attackAnim = 0.18;
    player.attackAnimMax = 0.18;
    player.swingArc = 0.55;
    player.swingRadius = 1;
    player.swingDir = null;
    player.swingLock = 0;
    const stats = player.stats;
    const attackBuff = player.buffs.atkUntil > this.time ? 1 + player.buffs.atkAmount : 1;
    this.refreshCombo();
    const comboMult = comboMultiplier(this.combo.stacks);
    const streakMult = streakMultiplier(this.streak.count);
    // Ölüm sonrası sarsıntı: 90 saniye boyunca vuruşlar zayıflar.
    const fatigue = player.fatigueUntil > this.time ? 0.88 : 1;
    // Beceri derecesi: castAbility sırasında skillPower > 1 olur (evrim bonusu dahil).
    const skillPower = player.skillPower || 1;
    // Hava, kodeks ve son kale çarpanları: küçük ama birleşince hissedilir.
    const weather = weatherCombat(this.sceneId);
    const lastStand = lastStandInfo(player);
    let attack = stats.attack * attackBuff * power * comboMult * streakMult * mercyDamageBonus(player, this.time) * fatigue * skillPower
      * (weather?.damage || 1) * (1 + codexDamageBonus(player)) * (1 + lastStand.damage);
    // Zayıf nokta: faz değişiminde açılan sırt çekirdeğinden vurulan hasar artar.
    const weakHit = isWeakHit(monster, player, this.time);
    if (weakHit) attack *= WEAK_DAMAGE;
    // İnfaz penceresi: canı %25'in altındaki hedefe daha ağır vurulur.
    const healthRatio = monster.hp / monster.maxHp;
    if (healthRatio <= 0.25) attack *= 1.2;
    // Kombo bitirici: zincirin beşinci vuruşu ek hasar ve geniş darbe üretir.
    const finisher = power === 1 && this.combo.stacks === 4;
    if (finisher) attack *= 1.2;
    // Kritik çarpanı tek kaynaktan gelir: beceri bonusu da tavana takılır.
    const critBonus = (player.stats.critDamage || 0) / 100;
    const result = rollDamage(attack, Math.min(90, this.critChance() + (weather?.crit || 0)), monster.armor, {
      attackerLevel: player.level,
      critMult: critMultiplier(player.level, critBonus),
    });
    if (player.gmOneShot) {
      result.damage = Math.max(result.damage, monster.hp);
      result.crit = true;
    }
    // İnfaz: canı %8'in altındaki normal yaratık her vuruşta anında düşer;
    // %10'un altında ise kritik vuruş infaz eder.
    if (monster.hp > 0 && !monster.boss && healthRatio <= 0.08) {
      result.damage = monster.hp + 1;
      result.executed = true;
    } else if (result.crit && !monster.boss && !monster.elite && monster.hp > 0
      && healthRatio <= 0.1) {
      result.damage = monster.hp + 1;
      result.executed = true;
    }
    // Savurma yönü: ardışık vuruşlar sağ/sol değişir, ritim oluşur.
    player.swingSide = -(player.swingSide || 1);

    // Otomatik vuruşlar kombo döngüsünde ilerler; yetenekler kendi izini korur.
    const basic = power === 1 && !options.fx;
    let step = COMBO_STEPS[0];
    if (!options.noFx) {
      if (basic) step = strikeStep(player, finisher, this.attackInput());
      const visual = strikeVisual(player, step);
      const fxType = options.fx || visual.type;
      const color = options.color || visual.color;
      const weight = options.weight || visual.weight;
      const spread = options.spread ?? visual.spread;
      if (fxType === 'slash') {
        const midX = (player.x + monster.x) / 2;
        const midY = (player.y + monster.y) / 2 - 12 + step.lift;
        const angle = Math.atan2(monster.y - player.y, monster.x - player.x);
        this.addFx({
          type: 'slash',
          x: midX,
          y: midY,
          angle,
          color,
          weight,
          spread,
          radius: visual.radius,
          flip: step.dir < 0,
          life: 0.24,
          maxLife: 0.24,
        });
        // Döner vuruş ve bitirici hedefin çevresinde ikinci bir yay açar.
        if (visual.swirl) {
          this.addFx({ type: 'swirl', x: midX, y: midY, angle, radius: visual.radius * 1.2, color, life: 0.34, maxLife: 0.34 });
        }
      } else if (fxType === 'impact') {
        this.addFx({
          type: 'impact',
          x: monster.x,
          y: monster.y - monster.radius * 0.6,
          color,
          radius: visual.radius,
          seed: rand(0, 6),
          life: 0.26,
          maxLife: 0.26,
        });
      } else {
        this.addProjectile(player.x, player.y - 26, monster.x, monster.y - monster.radius, fxType, color);
        // Döner vuruş/bitirici: menzilli silahta ikinci bir iz (yalnızca görsel).
        if (visual.trail > 1) {
          const offset = visual.trail > 2 ? 7 : 3;
          this.addProjectile(player.x, player.y - 26 + offset, monster.x, monster.y - monster.radius, fxType, color);
        }
      }
      if (basic) {
        // Gövde animasyonu adımla birlikte uzar ve yayı genişler.
        player.attackAnim = step.duration;
        player.attackAnimMax = step.duration;
        // Kilit: adımın iptal edilemeyen kısmı; sonrasında kaçış/yetenek kesebilir.
        player.swingLock = swingLockOf(step);
        // Zincir penceresi: sonraki temel vuruş bu an + pencere içinde "temiz".
        player.swingEndsAt = this.time + player.attackAnim;
        player.swingArc = step.arc;
        player.swingRadius = step.radius;
        // Gövde yayı ve efekt yayı aynı yöne savrulur.
        player.swingDir = step.dir;
        // Katmanlı ses: savurma rüzgârı + silahın kendi dokusu.
        for (const sound of strikeSoundLayers(player, step)) playSfx(sound);
        if (perfectSwing) {
          // Temiz zincir görünür olsun: kısa, parlak bir halka (hasar etkisi yok).
          this.addFx({
            type: 'ring', x: player.x, y: player.y - 20, radius: 44,
            color: '#fde68a', life: 0.22, maxLife: 0.22,
          });
        }
        // Ağır adımlarda temas noktasında ek kıvılcım.
        if (step.index >= 3) {
          this.addFx({ type: 'hit', x: monster.x, y: monster.y - monster.radius * 0.7, color: '#fde68a', seed: rand(0, 6), life: 0.3 });
        }
      }
    }

    const hpBefore = monster.hp;
    const dealt = this.damageMonster(monster, result.damage, { crit: result.crit, source: 'player' });
    // Taşan hasar: ölü hedefin üstünde kalan kısmın %15'i yakındaki rakiplere sıçrar.
    const overkill = Math.max(0, dealt - Math.max(0, hpBefore));
    if (overkill > 0) this.splashOverkill(monster, overkill);
    // Kombo bitirici ve infaz geri bildirimi.
    if (finisher) {
      this.addFx({ type: 'ring', x: player.x, y: player.y, radius: 62, color: '#fbbf24', life: 0.4, maxLife: 0.4 });
      this.addFloatingText(player.x, player.y - 64, 'KOMBO!', '#fbbf24', true);
      setShake(this, 2.2, 0.14);
      // Kombo bitirici artık küçük bir can yenilemesi de verir.
      const comboHeal = Math.round(player.stats.maxHp * 0.02);
      player.hp = Math.min(player.stats.maxHp, player.hp + comboHeal);
      this.addFloatingText(player.x, player.y - 48, `+${comboHeal}`, '#86efac', false);
      playSfx('crit');
      // Mikro-eğitim: bitiriciyi ilk kez gören oyuncuya zinciri anlat.
      guideEvent(player, 'combo');
    }
    if (result.executed) {
      this.addFx({ type: 'impact', x: monster.x, y: monster.y - monster.radius * 0.8, color: '#fde047', radius: 30, seed: 0.6, life: 0.35, maxLife: 0.35 });
      this.addFloatingText(monster.x, monster.y - monster.radius * 3, 'İNFAZ', '#fde047', true);
    }
    if (weakHit) {
      this.addFx({ type: 'ring', x: monster.x, y: monster.y - monster.radius * 0.6, radius: monster.radius * 2.2, color: '#7dd3fc', life: 0.35, maxLife: 0.35 });
      this.addFloatingText(monster.x, monster.y - monster.radius * 3.4, 'ZAYIF NOKTA', '#7dd3fc', true);
      guideEvent(player, 'weakpoint');
    }
    // Vuruş hissi: kısa donma + ses.
    this.hitStop = Math.max(this.hitStop, result.crit ? 0.045 : (basic ? step.hitStop : 0.012));
    playSfx(result.crit ? 'crit' : 'hit');
    this.addCombo();
    player.combatTimer = Math.max(player.combatTimer, 4);
    monster.revealed = true;
    monster.aggroUntil = this.time + 12;

    // Kritik hissi: küçük ve kısa sarsıntı. Temel vuruşlar artık sarsmaz;
    // sürekli vuruş temposunda ekranın titremesi oynanışı yoruyordu.
    if (result.crit) {
      setShake(this, 2.6, 0.16);
      this.addStatusStun(monster, result.damage);
    }
    // Kamera vurgusu: sarsıntıdan bağımsız, yönsüz bir "yakınlaşma darbesi".
    // Temiz zamanlama ve bitirici daha belirgin; "Hareketi azalt" bunu kapatır.
    this.camPunch = punchFor({ crit: result.crit, finisher, perfect: perfectSwing });
    // Geri savurma: figür vuruşun tersine 1–2 px kayar (yalnız geri bildirim).
    player.recoil = recoilFor(monster, player, result.crit || finisher ? 1 : 0.45);

    const lifesteal = (player.effects?.lifesteal || 0)
      + (player.buffs.leechUntil > this.time ? (player.buffs.leechAmount || 0) : 0);
    if (lifesteal > 0 && !player.dead) {
      const healed = result.damage * (lifesteal / 100);
      if (healed >= 1) {
        player.hp = Math.min(player.stats.maxHp, player.hp + healed);
        this.addFloatingText(player.x, player.y - 54, `+${Math.round(healed)}`, '#5eead4', false);
      }
    }

    if (options.dot && !monster.dead) {
      monster.dots.push({
        dps: options.dot.dps,
        until: this.time + options.dot.duration,
        acc: 0,
        color: options.dot.color || '#a3e635',
      });
    }
    return result;
  }

  addStatusStun(monster, damage) {
    if (monster.boss) return;
    if (chance(0.16 + Math.min(0.12, damage / 4000))) {
      monster.status = monster.status || {};
      monster.status.stun = { until: this.time + 0.35 };
      this.addFloatingText(monster.x, monster.y - monster.radius * 2.6, 'SERSEM', '#fde047', false);
    }
  }

  /** İnfaz taşması: ölü hedefin üstünde kalan hasarın bir kısmı çevreye sıçrar. */
  splashOverkill(source, overkill) {
    if (!source || !(overkill > 0)) return;
    const splash = Math.min(4000, Math.round(overkill * 0.15));
    if (splash < 3) return;
    let hits = 0;
    for (const monster of this.monsters) {
      if (monster === source || monster.dead || monster.boss) continue;
      if (monster.sceneId && monster.sceneId !== this.sceneId) continue;
      if (dist(source.x, source.y, monster.x, monster.y) > 110 + monster.radius) continue;
      this.damageMonster(monster, splash, { source: 'splash', dot: true });
      this.addFloatingText(monster.x, monster.y - monster.radius * 1.6, `sıçrama ${splash}`, '#c084fc', false);
      hits += 1;
      if (hits >= 4) break;
    }
    if (hits) {
      this.addFx({ type: 'nova', x: source.x, y: source.y, radius: 120, color: '#c084fc', life: 0.4, maxLife: 0.4 });
    }
  }

  damageMonster(monster, amount, options = {}) {
    if (!monster || monster.dead) return 0;
    let damage = Math.max(1, Math.round(amount));
    // Dünya bossu öfke fazında daha az hasar alır (skill döngüsü de hızlanır).
    if (monster.worldBoss && monster.damageTakenMult) {
      damage = Math.max(1, Math.round(damage * monster.damageTakenMult));
    }
    // Kesilen skill 4 saniyelik açık pencere bırakır: %50 fazla hasar.
    if (monster.worldBoss && this.worldBoss?.isExposed?.()) {
      damage = Math.max(1, Math.round(damage * 1.5));
    }
    monster.hp -= damage;
    this.worldBoss?.recordDamage(monster, damage, options);
    monster.hitFlash = 0.14;
    if (options.source === 'player') monster.aggroUntil = this.time + 8;
    if (!options.dot && setting('damageNumbers') !== false) {
      this.addDamageText(monster, damage, options);
    }
    if (options.source === 'player') {
      // Kritik: kıvılcım yerine beyaz çekirdekli temas patlaması.
      if (options.crit) {
        this.addFx({
          type: 'impact',
          x: monster.x,
          y: monster.y - monster.radius * 0.8,
          color: '#fde047',
          radius: 15 + monster.radius * 0.45,
          seed: rand(0, 6),
          // Kritik varyantı: daha beyaz çekirdek, daha kalın halka (adım 7).
          crit: true,
          life: 0.3,
          maxLife: 0.3,
        });
      } else {
        this.addFx({
          type: 'hit',
          x: monster.x,
          y: monster.y - monster.radius,
          color: '#fca5a5',
          seed: rand(0, 6),
          life: 0.25,
        });
      }
    }
    if (monster.hp <= 0) this.killMonster(monster, options.source || 'player', options.attacker);
    return damage;
  }

  killMonster(monster, source, attacker) {
    // Dünya bossunun ganimeti/ödülü ayrı sistemden dağıtılır.
    if (monster.worldBoss) {
      monster.hp = 0;
      monster.dead = true;
      monster.respawnTimer = Infinity;
      if (this.player?.target === monster) this.player.target = null;
      this.worldBoss?.finish('killed');
      return;
    }
    monster.hp = 0;
    monster.dead = true;
    monster.respawnTimer = monster.bossId ? BOSS_RESPAWN[1] * 4 : rand(8, 16);
    if (monster.area?.respawn) monster.respawnTimer = rand(monster.area.respawn[0], monster.area.respawn[1]);
    if (monster.runId) monster.respawnTimer = Infinity;
    if (this.player && this.player.target === monster) this.player.target = null;
    this.addFx({
      type: 'nova',
      x: monster.x,
      y: monster.y - 8,
      radius: monster.boss ? 100 : 34,
      color: monster.boss ? '#c084fc' : '#fca5a5',
      life: 0.45,
    });

    const partyKill = source === 'player' || (attacker && attacker.partyId === 'player');
    if (!partyKill) return;

    const player = this.player;
    player.kills += 1;
    // Öldürme atılmayı besler: kaçış zinciri sürdürülebilir kalır.
    player.dashCd = Math.max(0, (player.dashCd || 0) - 0.35);
    const codexGain = markMonster(player, monster);
    if (codexGain.isNew) this.codexFeedback(codexGain, monster);
    this.noteEvent('kills');
    if (monster.boss) this.noteEvent('boss');
    this.addStreak();
    playSfx(monster.boss ? 'level' : 'kill');

    const bloodmoonXp = this.events.monsterXpMultiplier();
    const loot = generateLoot(monster);
    const clanBonus = clanBonuses(player.progress?.clan);
    const goldMult = (monster.goldMult || 1) * streakLootMultiplier(this.streak.count) * (this.events.bloodmoon ? 1.6 : 1)
      * (1 + (player.blessingBonuses?.goldPct || 0) / 100 + clanBonus.goldPct / 100 + (player.revival?.goldPct || 0) / 100);
    const gold = Math.max(1, Math.round(loot.gold * goldMult));
    tagGold(player, 'av');
    player.gold += gold;
    this.addFloatingText(monster.x, monster.y - 44, `+${gold} altın`, '#fbbf24', false);
    const groupXpPct = this.party.xpBonus() + clanBonus.xpPct;
    this.gainXp(Math.round(monsterXp(monster) * bloodmoonXp * newcomerXpBonus(player.level) * (1 + groupXpPct / 100)), { fromKill: true });
    const clanGain = addClanXp(player, clanKillXp(monsterXp(monster)));
    if (clanGain.leveled) {
      recalcStats(player);
      this.hud.refresh();
      this.chat.system(`[Klan] ${clanGain.clan.name} ${clanGain.clan.level}. seviyeye yükseldi!`);
      this.ui.toast(`Klanın ${clanGain.clan.level}. seviyeye yükseldi!`, 'legendary');
    }
    this.bots.grantPartyXp(monster);

    const drops = rollMaterials(monster, player.revival?.dropPct || 0);
    for (const [key, count] of Object.entries(drops)) {
      if (!count) continue;
      player.materials[key] = (player.materials[key] || 0) + count;
      const def = MATERIALS[key];
      this.ui.toast(`${def.icon} ${def.name} ×${count} düştü!`, key === 'forge' ? 'good' : key === 'essence' ? 'warn' : 'legendary');
      if (key !== 'forge') this.chat.loot(`${player.name} adlı oyuncu ${def.name} düşürdü!`);
    }

    // Taşlar: T1 sık, T2 seyrek, T3/T4 çok nadir. Demirci'de eşyanın yuvasına takılır.
    for (const gem of rollGemDrop(monster)) {
      addGem(player, gem.type, gem.tier);
      const def = GEM_TYPES[gem.type];
      const label = gemLabel(gem.type, gem.tier);
      this.ui.toast(`${def.icon} ${label} düştü! Demirci'de (F) yuvaya tak.`, gem.tier >= 3 ? 'legendary' : 'good');
      if (gem.tier >= 3) this.chat.loot(`${player.name} adlı oyuncu ${label} düşürdü!`);
    }

    if (loot.potion) {
      player.potions += 1;
      this.ui.toast('İksir düştü!', 'good');
    }

    for (const item of loot.items) {
      const added = this.receiveItem(item);
      if (!added) continue;
      playSfx('loot');
      if (item.rarity === 'legendary') {
        this.chat.loot(`${player.name} adlı oyuncu ${item.name} düşürdü!`);
        this.ui.toast(`Efsanevi eşya: ${item.name}!`, 'legendary');
      } else if (item.rarity === 'epic') {
        this.ui.toast(`Destansı eşya: ${item.name}!`, 'warn');
        this.chat.loot(`${player.name} adlı oyuncu ${item.name} düşürdü!`);
      } else {
        this.ui.toast(`${item.name} düştü.`, 'good');
      }
    }

    // Av alanı ilerlemesi: normal avlar boss'u tetikler, slot boss'u
    // koleksiyona ve alana özel ödüle bağlar.
    if (monster.slotBoss) {
      this.onSlotBossKill(monster);
    } else if (monster.spotId) {
      const spot = HUNT_SPOT_BY_ID[monster.spotId];
      const record = recordSpotKill(player.progress, monster.spotId);
      if (record.ready && spot) {
        const state = spotState(player.progress, spot.id);
        // Çağrı ile açılan boss çift tetiklenmesin.
        if (state.nextBossAt > state.kills) this.spawnSlotBoss(spot, { silent: true });
      }
    }

    this.dailies.bump('kill', 1);
    this.dailies.bump('gold', gold);
    if (monster.event) bumpStat(player, 'rareHunts', 1);
    onKillEggs(this);

    // Sözleşmeler ve ustalık ilerlemesi
    this.contracts?.onKill(monster);
    this.contracts?.onGold(gold);
    // Ustalık kazancı yaratık seviyesiyle ölçeklenir: düşük seviye farmı
    // ustalığı şişirmez, geç oyun avı daha çok katkı verir.
    const masteryBase = monster.boss ? 160 : monster.elite ? 45 : 12;
    const masteryGain = Math.round(masteryBase * (0.6 + Math.min(1.4, monster.level / 40)));
    const mastery = addMasteryXp(player, masteryGain);
    if (mastery.leveled) {
      recalcStats(player);
      this.ui.toast(`Ustalık seviyesi ${mastery.level}! (kalıcı bonus)`, 'legendary');
      this.chat.system(`[Ustalık] Silah ustalığın ${mastery.level}. seviyeye ulaştı.`);
    }

    if (monster.bossId) this.onRegionBoss(monster);

    this.dailies.checkMilestones();
    this.hud.refresh();
    this.inventoryUI.render();
    this.journalUI.refresh();
    // Her avda senkron disk yazımı yapılmaz; 10 saniyelik otomatik kayıt
    // kirli bayrağı görüp tek seferde yazar.
    this.markDirty();
  }

  onRegionBoss(monster) {
    const player = this.player;
    const definition = REGION_BOSS_BY_ID[monster.bossId];
    const gateId = monster.gateId || null;
    if (!definition || !gateId) return;
    markBossDead(player, monster.bossId, gateId);
    if (gateId) openGate(gateId);
    this.contracts?.onBoss();
    const gate = PORTALS.find((entry) => entry.id === gateId);
    this.chat.system(`[Boss] ${definition.title} devrildi! ${gate?.name || 'Geçit'} açıldı.`);
    this.ui.toast(`${definition.title} yenildi — ${gate?.name || 'geçit'} açıldı!`, 'legendary');
    this.addFx({ type: 'nova', x: monster.x, y: monster.y, radius: 220, color: '#fde047', life: 1.2 });
    this.dailies.bump('event', 1);
    this.dailies.bump('boss', 1);
    this.dailies.checkMilestones();
  }

  gainXp(amount, options = {}) {
    const player = this.player;
    const xpBonus = 1 + (player.blessingBonuses?.xpPct || 0) / 100;
    amount = Math.max(1, Math.round(amount * xpBonus));
    // Dinlenme havuzu yalnızca av XP'sine uygulanır; görev ödülünü şişirmez.
    if (options.fromKill) {
      const rested = consumeRested(player, amount);
      if (rested.active) {
        amount += rested.bonusXp;
        this.restedFeedback = this.time;
      }
    }
    player.xp += amount;
    let need = xpNeeded(player.level);
    let leveled = false;
    while (player.xp >= need && player.level < 60) {
      player.xp -= need;
      player.level += 1;
      // Her 2 seviyede bir iksir: erken oyunun iksir ekonomisi rahatlasın.
      if (player.level % 2 === 0) player.potions += 1;
      leveled = true;
      recalcStats(player);
      player.hp = Math.min(player.stats.maxHp, player.hp + player.stats.maxHp * 0.35);
      player.mana = player.stats.maxMana;
      need = xpNeeded(player.level);
      this.chat.level(`${player.name} ${player.level}. seviyeye ulaştı!`);
      this.ui.toast(`Seviye atladın! Sv ${player.level}`, 'good');
      this.addFx({ type: 'heal', x: player.x, y: player.y - 34, color: '#a3e635', life: 0.7 });
      this.addFx({ type: 'nova', x: player.x, y: player.y - 20, radius: 96, color: '#a3e635', life: 0.7 });
      this.addFx({ type: 'sparks', x: player.x, y: player.y - 26, color: '#fde047', seed: rand(0, 6), life: 0.55 });
      this.dailies.ensure();
    }
    // Sv60'ta XP kaybolmaz: 2.000 XP = 1 Miras puanı. Biriken eski XP de
    // ilk yüklemede aynı havuza aktarılır.
    let revivalGain = null;
    if (player.level >= 60) {
      const overflow = Math.max(0, player.xp);
      player.xp = 0;
      ensureRevival(player).seeded = true;
      revivalGain = addRevivalXp(player, overflow);
      if (revivalGain.pointsGained > 0) {
        this.chat.system(`[Miras] ${player.name} ${revivalGain.pointsGained} Miras puanı kazandı. (V)`);
        this.ui.toast(`Miras puanı +${revivalGain.pointsGained}! Stat panelinden (V) harca.`, 'legendary');
      }
    }
    if (leveled || revivalGain?.pointsGained) {
      playSfx('level');
      this.hud.refresh();
      this.inventoryUI.render();
      this.journalUI.refresh();
      this.statsUI?.refresh();
    } else if (player.level >= 60) {
      // 2.000 XP dolmadan da Miras çubuğu ilerlesin.
      this.hud.refresh();
      this.statsUI?.refresh();
    }
  }

  playerArmor() {
    const player = this.player;
    const buff = player.buffs.armorUntil > this.time ? player.buffs.armorAmount || 0 : 0;
    const weak = player.status?.weaken?.until > this.time ? 1 - (player.status.weaken.amount || 0.15) : 1;
    return Math.max(0, (player.stats.armor + buff) * weak);
  }

  damagePlayer(amount, sourceMonster = null, options = {}) {
    const player = this.player;
    if (!player || player.dead) return;
    if (player.gmGod) return;
    // Atılma sırasında gelen hasar sıyrılır.
    if (player.dash && player.dash.iframe > 0) {
      if (!options.silent) {
        this.addFloatingText(player.x, player.y - 58, 'sıyırdın', '#7dd3fc', false);
        this.grantPerfectDodge(sourceMonster);
      }
      return;
    }
    const grace = 1 - newcomerDamageReduction(player.level);
    const mercy = 1 - mercyDamageReduction(player, this.time);
    // Öfke hasarı yaratık tarafında tek yerde (monster-ai effectiveAttack)
    // uygulanır; burada ikinci kez çarpmak hasarı iki katına çıkarıyordu.
    let damage = Math.max(1, amount * this.events.monsterDamageMultiplier() * grace * mercy);
    // Okçu rüzgar adımı: kısa süreli sıyırma
    if ((player.buffs.evadeUntil || 0) > this.time) {
      damage *= 1 - Math.max(0, Math.min(0.5, player.buffs.evadeAmount ?? 0.25));
    }
    // Pasif ağaç: gelen hasar azaltması.
    if ((player.stats.damageReduction || 0) > 0) {
      damage *= 1 - Math.min(45, player.stats.damageReduction) / 100;
    }
    // Biyom havası ve son kale: gelen hasarı küçük oranda değiştirir.
    damage *= weatherCombat(this.sceneId)?.incoming || 1;
    damage *= 1 - lastStandInfo(player).reduction;
    if (player.shield.amount > 0 && player.shield.until > this.time) {
      const absorbed = Math.min(player.shield.amount, damage);
      player.shield.amount -= absorbed;
      damage -= absorbed;
      if (absorbed > 0 && !options.silent) {
        this.addFloatingText(player.x, player.y - 58, `-${Math.round(absorbed)} kalkan`, '#7dd3fc', false);
      }
    }
    if (damage <= 0) return;
    player.hp -= damage;
    this.trackDamageTaken(sourceMonster, damage);
    if (!options.silent) {
      this.addFloatingText(player.x, player.y - 46, `-${Math.round(damage)}`, '#fca5a5', false);
      setShake(this, 1.6, 0.12);
      this.hurtFlash = Math.min(1, this.hurtFlash + 0.18 + (damage / Math.max(1, player.stats.maxHp)) * 2.2);
      this.hitStop = Math.max(this.hitStop, 0.035);
      // Hasar alan oyuncu da kaynaktan uzağa savrulur; yön kaynak yoksa yoktur.
      if (sourceMonster) player.recoil = recoilFor(sourceMonster, player, 0.6);
      playSfx('hurt');
    }
    if (!options.noCombat) {
      player.combatTimer = Math.max(player.combatTimer, 5);
      this.streak.count = 0;
      this.combo.stacks = 0;
    }

    const thorns = (player.effects?.thorns || 0)
      + ((player.buffs.thornsUntil || 0) > this.time ? (player.buffs.thornsAmount || 0) : 0);
    if (sourceMonster && !sourceMonster.dead && thorns > 0) {
      const reflected = Math.max(1, Math.round(damage * (thorns / 100)));
      this.damageMonster(sourceMonster, reflected, { source: 'player' });
      this.addFloatingText(sourceMonster.x, sourceMonster.y - sourceMonster.radius * 2, `${reflected} diken`, '#a3e635', false);
    }

    if (player.hp <= 0) this.playerDie();
  }

  /**
   * Mükemmel kaçınma: atılmanın dokunulmazlık penceresinde sıyrılan vuruş,
   * kısa süreli kritik fırsatı ve mana iadesi verir. Aynı pencerede üst üste
   * tetiklenmez; oyuncu bunu bilinçli zamanlamayla açar.
   */
  grantPerfectDodge(sourceMonster) {
    const player = this.player;
    if (!player || player.dead) return;
    if ((player.buffs.perfectUntil || 0) > this.time) return;
    player.buffs.perfectUntil = this.time + 2.5;
    player.buffs.perfectBonus = 18;
    // Mükemmel kaçınma atılmayı da ödüllendirir: bekleme süresi kısalır.
    player.dashCd = Math.max(0, (player.dashCd || 0) - 0.8);
    const refund = Math.round(player.stats.maxMana * 0.08);
    player.mana = Math.min(player.stats.maxMana, player.mana + refund);
    this.addFx({ type: 'ring', x: player.x, y: player.y, radius: 46, color: '#7dd3fc', life: 0.45, maxLife: 0.45 });
    this.addFx({ type: 'sparks', x: player.x, y: player.y - 24, color: '#bae6fd', seed: 1.1, life: 0.4 });
    this.addFloatingText(player.x, player.y - 68, 'FIRSAT!', '#7dd3fc', true);
    if (sourceMonster) this.addFx({ type: 'nova', x: sourceMonster.x, y: sourceMonster.y, radius: 40, color: '#7dd3fc', life: 0.3 });
    playSfx('dash');
    this.hud?.refresh?.();
  }

  healPlayer(amount, scaleWithPower = false) {
    return this.healAlly({ kind: 'player', ref: this.player }, amount, scaleWithPower);
  }

  healAlly(ally, amount, scaleWithPower = true) {
    const player = this.player;
    if (!ally || !ally.ref || !player) return 0;
    const target = ally.ref;
    const isPlayer = ally.kind === 'player';
    const maxHp = isPlayer ? player.stats.maxHp : target.maxHp;
    if (!maxHp) return 0;
    const multiplier = scaleWithPower ? 1 + (player.effects?.healPower || 0) / 100 : 1;
    const before = target.hp;
    target.hp = Math.min(maxHp, target.hp + amount * multiplier);
    const healed = Math.max(0, Math.round(target.hp - before));
    if (healed > 0) {
      this.addFloatingText(target.x, target.y - (isPlayer ? 46 : 38), `+${healed}`, isPlayer ? '#86efac' : '#5eead4', false);
      this.addFx({ type: 'heal', x: target.x, y: target.y - 28, color: '#5eead4', life: 0.5 });
    }
    if (isPlayer) this.hud.refresh();
    return healed;
  }

  /** Son 15 saniyede alınan hasarı kaynağına göre biriktirir (ölüm özeti). */
  trackDamageTaken(sourceMonster, damage) {
    const name = sourceMonster?.name || 'Çevresel etki';
    // Sıralı son üç vuruş: ölüm ekranında "beni ne öldürdü" sırası görünür.
    this.recentHits = pushDeathHit(this.recentHits, { name, amount: damage, at: this.time });
    const entry = this.recentDamage.find((row) => row.name === name);
    if (entry) {
      entry.amount += damage;
      entry.at = this.time;
    } else {
      this.recentDamage.push({ name, amount: damage, at: this.time });
    }
    this.recentDamage = this.recentDamage
      .filter((row) => this.time - row.at <= 15)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }

  /**
   * Ölüm ekranına "seni ne öldürdü" satırları üretir: son üç vuruş, kaynağı
   * ve ne kadar önce geldiği. En yeni vuruş (ölümü getiren) en üstte.
   */
  damageRecap() {
    const total = this.recentDamage.reduce((sum, row) => sum + row.amount, 0) || 1;
    // Önemsiz kalemler (%2 altı) ölüm ekranını kalabalıklaştırmaz; kalan
    // vuruşlardan en yeni üçü kaynağıyla yazılır.
    const hits = this.recentHits.filter((row) => row.amount / total >= 0.02);
    return deathHitLines(hits, this.time);
  }

  playerDie() {
    const player = this.player;
    player.dead = true;
    player.hp = 0;
    playSfx('death');
    player.target = null;
    player.moveTarget = null;
    player.status = {};
    this.streak.count = 0;
    this.combo.stacks = 0;
    this.deathTimer = this.deathDuration;
    bumpStat(player, 'deaths', 1);
    this.dailies.checkMilestones();

    // Dünya bossu arenası: ölüm kaçınılmaz ama cezasız. 5 sn sonra güneydeki
    // güvenli kampta yeniden doğulur; altın/XP kaybı ve sarsıntı yoktur.
    const inBossArena = this.sceneId === WORLD_BOSS_ARENA.scene;
    if (inBossArena) {
      this.deathTimer = 5;
      this.deathDuration = 5;
      this.lastDeath = {
        worldBoss: true,
        goldPct: 0,
        xpLoss: 0,
        bossReset: null,
        dungeon: false,
        lines: [
          '5 sn sonra güneydeki güvenli kampta yeniden doğacaksın.',
          'Ölüm cezası yok: altın, XP ve sarsıntı kaybı yok.',
          'Kamp, dünya bossunun hasarına kapalıdır.',
          ...this.damageRecap(),
        ],
      };
      this.chat.system(`[Dünya Bossu] ${player.name} biçildi — 5 sn sonra güvenli kampta yeniden doğacak.`);
      this.addFx({ type: 'nova', x: player.x, y: player.y, radius: 90, color: '#ef4444', life: 0.8 });
      this.hud.refresh();
      this.save();
      return;
    }
    this.deathDuration = 4;

    // Ceza ölüm yerine göre ağırlaşır: av alanında ölmek kasabadakinden daha pahalı.
    const zone = this.currentZone();
    const danger = zone?.danger || 1;
    const inHunt = !isTownPoint(player.x, player.y);
    const goldPct = clamp(0.08 + 0.02 * danger + (inHunt ? 0.02 : 0), 0.08, 0.26);
    const xpLoss = Math.min(player.xp, Math.round(xpNeeded(player.level) * (inHunt ? 0.08 : 0.04)));

    // Boss yaralarını sarar: ölüm dövüşü baştan başlatır, bedava ilerleme yok.
    let bossReset = null;
    for (const monster of this.monsters) {
      if (monster.dead || !monster.boss || monster.worldBoss) continue;
      if (monster.sceneId && monster.sceneId !== this.sceneId) continue;
      if (dist(player.x, player.y, monster.x, monster.y) > 1200) continue;
      monster.hp = monster.maxHp;
      monster.enraged = false;
      monster.windup = null;
      monster.attackCd = 1.2;
      monster.aggroUntil = 0;
      monster.dots = [];
      monster.status = {};
      bossReset = monster.name;
    }
    if (bossReset) this.monsters = this.monsters.filter((monster) => !monster.summonedBy);

    const dungeonLost = !!this.dungeon?.run;
    this.lastDeath = {
      goldPct,
      xpLoss,
      fatigue: 90,
      bossReset,
      dungeon: dungeonLost,
      lines: [
        `${fmt(Math.round(player.gold * goldPct))} altın (%${Math.round(goldPct * 100)})`,
        xpLoss > 0 ? `${fmt(xpLoss)} XP` : null,
        '90 sn sarsıntı: verilen hasar -%12',
        bossReset ? `${bossReset} yaralarını sardı` : null,
        dungeonLost ? 'Zindan koşusu sona erdi' : null,
        ...this.damageRecap(),
      ].filter(Boolean),
    };

    this.chat.system(`${player.name} yenildi. Kasabada yeniden doğacak.`);
    if (bossReset) this.chat.system(`[Savaş] ${bossReset} yaralarını sardı ve yeniden meydana çıktı.`);
    this.addFx({ type: 'nova', x: player.x, y: player.y, radius: 80, color: '#ef4444', life: 0.8 });
    this.save();
  }

  respawnPlayer() {
    const player = this.player;
    const death = this.lastDeath || {};
    if (death.worldBoss) {
      this.lastDeath = null;
      this.deathDuration = 4;
      player.dead = false;
      this.recentDamage = [];
      const boss = this.worldBoss?.activeMonster();
      if (boss) {
        if (this.sceneId !== WORLD_BOSS_ARENA.scene) {
          this.goToScene(WORLD_BOSS_ARENA.scene, { x: WORLD_BOSS_SAFE.x, y: WORLD_BOSS_SAFE.y });
        }
        // Güvenli kamp: boss'un alan skillerinin tamamen dışında, çarpışmasız nokta.
        const spot = nearestFreePoint(WORLD_BOSS_SAFE.x, WORLD_BOSS_SAFE.y, 14, 120);
        player.x = spot.x;
        player.y = spot.y;
        player.moveTarget = null;
        this.updateCamera();
      } else {
        this.goToScene('town', { x: 700, y: 970 });
      }
      player.hp = Math.round(player.stats.maxHp * 0.8);
      player.mana = player.stats.maxMana;
      player.target = null;
      player.moveTarget = null;
      player.shield = { amount: 0, until: 0 };
      player.status = {};
      player.dash = null;
      player.dashCd = 0;
      player.combatTimer = 0;
      player.mercyUntil = this.time + 5;
      if (player.buffs) {
        for (const key of Object.keys(player.buffs)) {
          if (key.endsWith('Until')) player.buffs[key] = 0;
        }
      }
      this.chat.system(`${player.name} güvenli kampta yeniden doğdu. Hasar tablosu seni bekliyor.`);
      this.ui.toast('Güvenli kampta doğdun — 5 sn koruma.', 'good');
      this.hud.refresh();
      this.save();
      return;
    }
    const goldPct = death.goldPct ?? 0.12;
    const lost = Math.min(player.gold, Math.round(player.gold * goldPct));
    player.gold = Math.max(0, player.gold - lost);
    const xpLost = Math.min(player.xp, death.xpLoss || 0);
    player.xp = Math.max(0, player.xp - xpLost);
    if (death.dungeon) this.dungeon?.abandon?.();
    this.lastDeath = null;
    player.dead = false;
    this.recentDamage = [];
    this.recentHits = [];
    this.goToScene('town', { x: 700, y: 970 });
    player.hp = Math.round(player.stats.maxHp * 0.6);
    player.mana = player.stats.maxMana;
    player.target = null;
    player.moveTarget = null;
    player.shield = { amount: 0, until: 0 };
    player.status = {};
    player.dash = null;
    player.dashCd = 0;
    player.combatTimer = 0;
    player.fatigueUntil = this.time + 90;
    player.mercyUntil = this.time + 120;
    player.buffs = {
      atkUntil: 0, atkAmount: 0, windUntil: 0, windSpeed: 40, critBonus: 0,
      thornsUntil: 0, thornsAmount: 0,
      armorUntil: 0, armorAmount: 0, evadeUntil: 0,
      focusUntil: 0, focusBonus: 0, leechUntil: 0, leechAmount: 0,
    };
    this.updateCamera();
    const details = [];
    if (lost) details.push(`${fmt(lost)} altın`);
    if (xpLost) details.push(`${fmt(xpLost)} XP`);
    this.chat.system(`${player.name} kasabada yeniden doğdu${details.length ? ` (${details.join(', ')} kaybı)` : ''}.`);
    this.ui.toast(`Kasabada yeniden doğdun${details.length ? ` — ${details.join(' · ')} kaybettin` : ''}.`, 'warn');
    this.ui.toast('Sarsıntı: 90 sn boyunca verilen hasar %12 azalır.', 'bad');
    this.ui.toast('Toparlanma: 2 dk boyunca %30 daha az hasar alırsın.', 'good');
    this.hud.refresh();
    this.save();
  }

  // ---------- Güncelleme ----------
  updateClock(dt) {
    this.clock += (24 / DAY_LENGTH) * dt;
    if (this.clock >= 24) {
      this.clock -= 24;
      this.dayIndex += 1;
      // Oyun günü yalnızca atmosferi (ışık, gece eliti, hava) besler; günlük
      // içerik gerçek takvim gününe bağlıdır.
      this.chat?.system(`[Gün] ${this.dayIndex + 1}. gün başladı.`);
      this.dailies.ensure();
      this.journalUI?.refresh();
    }
    this.hour = this.clock;
  }

  /** Dinlenme havuzu, günlük giriş serisi ve otomatik iksir. */
  revampTick(dt, player) {
    ensureRevamp(player);
    if (!this.revampReady || this.time >= (this.nextDailyCheck || 0)) {
      this.revampReady = true;
      // Gece yarısını oyunu kapatmadan yakalamak için dakikada bir yoklanır.
      this.nextDailyCheck = this.time + 60;
      const login = claimDailyLogin(player);
      if (login) {
        const extras = [`${login.gold} altın`, `${login.potions} iksir`];
        if (login.essence) extras.push(`${login.essence} öz`);
        this.chat.system(`[Günlük] ${login.streak}. gün serisi — ${extras.join(', ')}.`);
        this.ui.toast(`Günlük giriş: ${login.streak}. gün — ${extras.join(' · ')}`, login.milestone ? 'legendary' : 'good');
        this.hud.refresh();
        this.save();
      }
    }
    // Kasabada geçirilen süre dinlenme havuzuna dönüşür (en fazla 45 dk).
    if (this.sceneId === 'town' && !player.dead) addRested(player, dt);
    this.autoPotionTick(player);
  }

  autoPotionTick(player) {
    const threshold = Number(setting('autoPotion')) || 0;
    if (!threshold || player.dead || player.potions <= 0) return;
    if (this.time < this.autoPotionAt) return;
    if (player.potionCd > 0) return;
    if (player.hp / player.stats.maxHp * 100 > threshold) return;
    this.usePotion();
    this.autoPotionAt = this.time + 3;
  }

  update(dt) {
    // Müzik yoğunluğu: savaşta tempo artar (0.5 sn'de bir güncellenir).
    if (this._musicAt === undefined || this.time > this._musicAt) {
      this._musicAt = this.time + 0.5;
      const fighting = (this.player?.combatTimer || 0) > 0;
      setMusicIntensity(fighting ? 1 : 0.25);
      updateAmbient(ambientMix({
        hour: this.hour,
        scene: this.sceneId,
        danger: this.currentZone()?.danger ?? 1,
        inCombat: fighting,
      }));
    }
    if (!this.player) return;
    this.time += dt;
    this.net?.tick(dt);
    const player = this.player;

    this.updateClock(dt);
    this.revampTick(dt, player);
    this.processTimed();
    this.updateHuntSpots();
    this.ui.update(dt);
    this.touch?.tick?.(dt);
    this.friendsUI?.tick(dt);
    player.attackAnim = Math.max(0, (player.attackAnim || 0) - dt);
    player.swingLock = Math.max(0, (player.swingLock || 0) - dt);
    // Kilit dolduktan sonra hareket savuruşu keser (animasyon iptali); hasar
    // zaten vuruş anında uygulandı, bu yüzden DPS değişmez.
    if (player.attackAnim > 0 && player.swingLock === 0
      && (player.moveTarget || player.dash || this.attackInput())) {
      cancelSwing(player);
    }
    player.bumpTimer = Math.max(0, (player.bumpTimer || 0) - dt);
    player.combatTimer = Math.max(0, (player.combatTimer || 0) - dt);
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    this.refreshCombo();
    if (this.bump) {
      this.bump.life -= dt;
      if (this.bump.life <= 0) this.bump = null;
    }
    if (this.camShake) {
      this.camShake.life -= dt;
      if (this.camShake.life <= 0) this.camShake = null;
    }
    if (this.camPunch) {
      this.camPunch.life -= dt;
      if (this.camPunch.life <= 0) this.camPunch = null;
    }
    if (player.recoil) {
      player.recoil.life -= dt;
      if (player.recoil.life <= 0) player.recoil = null;
    }

    if (player.dead) {
      this.deathTimer -= dt;
      player.vx = 0;
      player.vy = 0;
      if (this.deathTimer <= 0) this.respawnPlayer();
    } else {
      this.updatePlayer(dt);
      tickStatuses(this, dt);
    }

    this.updateMonsters(dt);
    updateHazards(this, dt);
    this.bots.update(dt);
    this.worldBoss.update(dt);
    this.market.update(dt);

    if (player.dead) {
      this.dungeon.update(dt);
    } else {
      this.exploration.update();
      updateEggs(this, dt);
      this.events.update(dt);
      this.dailies.ensure();
      this.questline.update(dt);
      this.expeditions.update(dt);
      this.dungeon.update(dt);
      this.updateRegionIntro();
      this.updateSubRegionIntro();
      this.updateInteractPrompt();
    }

    this.lairs.update(dt);

    // Yerinde ayıklama (R95): `filter` her karede yeni dizi kuruyordu — liste boş
    // olsa bile. Aynı dizi korunur, yalnız uzunluğu kısalır.
    for (const fx of this.fx) fx.life -= dt;
    let keptFx = 0;
    for (let i = 0; i < this.fx.length; i += 1) {
      const effect = this.fx[i];
      if (effect.life > 0) {
        this.fx[keptFx] = effect;
        keptFx += 1;
      }
    }
    this.fx.length = keptFx;

    for (const text of this.floatingTexts) {
      text.life -= dt;
      text.y += text.vy * dt;
      text.vy += 26 * dt;
    }
    let keptTexts = 0;
    for (let i = 0; i < this.floatingTexts.length; i += 1) {
      const text = this.floatingTexts[i];
      if (text.life > 0) {
        this.floatingTexts[keptTexts] = text;
        keptTexts += 1;
      }
    }
    this.floatingTexts.length = keptTexts;

    if (this.moveMarker) {
      this.moveMarker.life -= dt;
      if (this.moveMarker.life <= 0) this.moveMarker = null;
    }

    if (player.buffs.atkUntil < this.time) player.buffs.atkAmount = 0;
    if (player.buffs.windUntil < this.time) player.buffs.critBonus = 0;
    if (player.shield.until < this.time) player.shield.amount = 0;

    this.autosaveTimer -= dt;
    if (this.autosaveTimer <= 0) {
      this.autosaveTimer = AUTOSAVE_MS / 1000;
      // Kirli bayrak varsa ya da son tam kayıttan 60 sn geçtiyse yaz.
      if (this.dirty || this.time - (this.lastSaveAt || 0) >= 60) this.save();
    }
  }

  updateRegionIntro() {
    const region = this.currentRegion();
    if (region === this.lastRegion) return;
    this.lastRegion = region;
    const zone = this.currentZone();
    if (!zone) return;
    this.ui.showZone(zone.name);
    if (zone.danger >= 1.5) {
      this.chat.system(`[Bölge] ${zone.name} — tehlike: ${dangerLabel(zone.danger)}. Yenilenme %${Math.round((1 - zone.regen) * 100)} daha yavaş.`);
      this.ui.toast(`${zone.name}: tehlike ${dangerLabel(zone.danger)} · yenilenme zayıf`, zone.danger >= 2.6 ? 'bad' : 'warn');
    }
  }

  /** Harita içindeki alt bölgelere girince kısa bir keşif duyurusu yapar. */
  updateSubRegionIntro() {
    const player = this.player;
    if (!player) return;
    const region = regionAtPosition(this.sceneId, player.x, player.y);
    const key = region ? `${this.sceneId}:${region.id}` : `${this.sceneId}:open`;
    if (key === this.lastSubRegion) return;
    this.lastSubRegion = key;
    if (!region) return;
    this.ui.showZone(region.name);
    this.chat.system(`[Keşif] ${region.name} — ${region.desc}`);
  }

  /**
   * Rehber görevinin dünyadaki hedefi. Aynı sahnedeyse doğrudan noktayı,
   * başka sahnedeyse o sahneye açılan kapıyı döndürür (yön oku için).
   */
  questObjective() {
    const player = this.player;
    if (!player || player.dead) return null;
    const quest = this.questline?.current?.();
    const scene = this.sceneId;
    // R95: nokta ve etiket yeniden kullanılan nesnede döner; kare başına
    // kapanış (closure), dizi ve sıralama kurulmaz. Çağıran noktayı yalnız aynı
    // karede okur (`drawQuestMarker`).
    const out = this.questPoint || (this.questPoint = { x: 0, y: 0, label: '' });

    // Rehber görevleri bittiyse sıradaki iş bölge seferidir.
    if (!quest) {
      const step = this.expeditions?.stepFor?.(this.sceneId);
      if (!step) return null;
      return questGatePoint(out, scene, step.scene, step.x, step.y - 46, 'Sefer');
    }

    if (quest.id === 'first_blood') {
      const monster = nearestQuestMonster(this, player);
      return monster ? questPoint(out, monster.x, monster.y - monster.radius * 1.8, 'Av') : null;
    }
    if (quest.id === 'explore_two') {
      const site = nearestQuestSite(player, scene);
      if (site) return questPoint(out, site.x, site.y - 44, 'Keşif');
      const anywhere = DISCOVERY_SITES.find((entry) => !hasDiscovered(player, entry.id));
      return anywhere
        ? questGatePoint(out, scene, anywhere.scene || anywhere.region, anywhere.x, anywhere.y - 44, 'Keşif')
        : null;
    }
    if (quest.id === 'gear_up') {
      const smith = NPCS.find((npc) => npc.role === 'forge');
      return smith ? questGatePoint(out, scene, 'town', smith.x, smith.y - 46, 'Demirci') : null;
    }
    if (quest.id === 'sylvanor') {
      const boss = this.monsters.find((m) => m.bossId === 'treant' && !m.dead);
      if (boss) return questGatePoint(out, scene, 'forest', boss.x, boss.y - 60, 'Koru Lordu');
      const portal = PORTALS.find((entry) => entry.target?.scene === 'forest');
      return portal ? questPoint(out, portal.x, portal.y - 14, 'Orman kapısı') : null;
    }
    return null;
  }

  updateInteractPrompt() {
    const player = this.player;
    if (!player) return;
    let prompt = null;
    if (this.exploration.nearest) {
      prompt = { text: `${this.exploration.nearest.name} — E ile keşfet`, x: this.exploration.nearest.x, y: this.exploration.nearest.y };
    } else {
      const entry = this.nearestInteractable(140);
      if (entry) {
        const label = entry.kind === 'lair' ? `Gizli İn — ${entry.name}` : `${entry.icon} ${entry.name}`;
        prompt = { text: `${label} — E`, x: entry.x, y: entry.y };
      }
      else {
        for (const event of this.events.active) {
          if (event.sceneId && event.sceneId !== this.sceneId) continue;
          if (event.kind !== 'wanderer' && event.kind !== 'stranger') continue;
          if (dist(player.x, player.y, event.x, event.y) < 90) {
            prompt = { text: `${event.name} — E`, x: event.x, y: event.y };
            break;
          }
        }
        if (!prompt) {
          for (const event of this.events.active) {
            if (event.sceneId && event.sceneId !== this.sceneId) continue;
            if (event.kind !== 'meteor' || event.collected) continue;
            if (dist(player.x, player.y, event.x, event.y) <= event.radius) {
              prompt = { text: 'Krater — E ile topla', x: event.x, y: event.y };
              break;
            }
          }
        }
      }
    }
    this.interactPrompt = prompt;
  }

  updatePlayer(dt) {
    const player = this.player;
    player.attackCd = Math.max(0, player.attackCd - dt);
    player.potionCd = Math.max(0, player.potionCd - dt);
    for (let i = 0; i < player.cooldowns.length; i += 1) {
      player.cooldowns[i] = Math.max(0, player.cooldowns[i] - dt);
    }
    player.dashCd = Math.max(0, (player.dashCd || 0) - dt);
    if (player.dash) {
      this.updateDash(player, dt);
      this.updateCamera(dt);
      return;
    }

    const stunned = isStunned(player, this.time);
    const windMult = player.buffs.windUntil > this.time ? 1 + (player.buffs.windSpeed || 40) / 100 : 1;
    const slowMult = statusSpeedMultiplier(player, this.time);
    const speed = (player.stats.moveSpeed || PLAYER_MOVE_SPEED) * windMult * slowMult * (player.gmFast ? 2.4 : 1);

    let dx = 0;
    let dy = 0;
    if (!stunned) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
      const touch = this.touchVector;
      if (touch && (touch.x || touch.y)) {
        dx += touch.x;
        dy += touch.y;
      }
    }

    if (this.touchAttack > 0) {
      this.touchAttack -= dt;
      if (this.touchAttack <= 1.05) this.touchAttackNearest();
    }

    if (dx !== 0 || dy !== 0) {
      const length = Math.hypot(dx, dy) || 1;
      const moved = moveWithCollision(player.x, player.y, (dx / length) * speed * dt, (dy / length) * speed * dt, 12);
      player.vx = (moved.x - player.x) / dt;
      player.vy = (moved.y - player.y) / dt;
      player.x = moved.x;
      player.y = moved.y;
      if (moved.blocked) this.onBlocked(moved.bump);
      if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
      player.moveTarget = null;
      // Koşarken ayak tozu: hareketin ağırlığını hissettirir.
      this.stepDust = (this.stepDust || 0) - dt;
      if (this.stepDust <= 0) {
        this.stepDust = 0.26;
        this.addFx({ type: 'dust', x: player.x, y: player.y + 1, color: this.groundDustColor(), seed: rand(0, 6), life: 0.32 });
      }
    } else {
      player.vx = 0;
      player.vy = 0;
      const target = player.target;
      if (target && !target.dead && !stunned) {
        const d = dist(player.x, player.y, target.x, target.y);
        const reach = player.stats.range + target.radius - 4;
        if (d > reach) this.moveToward(player, target.x, target.y, speed, dt);
      } else if (player.moveTarget && !stunned) {
        const point = player.moveTarget;
        const d = dist(player.x, player.y, point.x, point.y);
        if (d > 8) {
          this.moveToward(player, point.x, point.y, speed, dt);
        } else {
          player.moveTarget = null;
          if (point.npcId) {
            const npc = NPCS.find((entry) => entry.id === point.npcId);
            if (npc) this.interactNpc(npc);
          } else if (point.interactId) {
            const entry = PORTALS.find((item) => item.id === point.interactId);
            if (entry) this.useInteractable(entry);
          }
        }
      }
    }

    player.x = clamp(player.x, 24, MAP.w - 24);
    player.y = clamp(player.y, 24, MAP.h - 24);

    const target = player.target;
    if (target) {
      player.aimAngle = Math.atan2(target.y - player.y, target.x - player.x);
    } else {
      player.aimAngle = player.facing > 0 ? -0.35 : Math.PI + 0.35;
    }
    if (target && !target.dead && !stunned) {
      const d = dist(player.x, player.y, target.x, target.y);
      const reach = player.stats.range + target.radius - 2;
      if (d <= reach && player.attackCd <= 0) {
        player.attackCd = player.stats.attackInterval;
        player.attackAnim = 0.18;
        this.hitMonster(target, 1);
      }
    } else if (target && target.dead) {
      player.target = null;
    }

    // Yenilenme: bölge tehlikesi ve dinlenme
    const zone = this.currentZone();
    // Dinlenme alanı ateşin kendi konumundan okunur; sahne düzeni değişince
    // eski sabit koordinat yüzünden "ateşin yanında" yenilenme kaybolmaz.
    const restNpc = this.sceneId === 'town' ? NPCS.find((npc) => npc.role === 'rest') : null;
    const restDistance = restNpc ? dist(player.x, player.y, restNpc.x, restNpc.y) : Infinity;
    const inTown = isTownPoint(player.x, player.y);
    const inBossCamp = this.sceneId === WORLD_BOSS_ARENA.scene
      && !!this.worldBoss?.isSafeCamp(player.x, player.y);
    const resting = (this.sceneId === 'town' && !!restNpc && restDistance < 120 && inTown) || inBossCamp;
    player.resting = resting;
    const rates = regenRates(zone, resting);
    const inCombat = player.combatTimer > 0;
    const danger = zone?.danger || 1;
    let hpRate = rates.hp;
    let manaRate = rates.mana;
    if (inCombat) {
      hpRate *= 0.25;
      manaRate *= 0.35;
    }
    if (danger >= 3 && !resting) {
      hpRate *= 0.35;
      manaRate *= 0.5;
    }
    if (inBossCamp) {
      hpRate *= 1.8;
      manaRate *= 1.8;
    }
    player.hp = Math.min(player.stats.maxHp, player.hp + player.stats.maxHp * hpRate * dt);
    player.mana = Math.min(
      player.stats.maxMana,
      player.mana + (player.stats.maxMana * manaRate + (player.stats.manaRegen || 0)) * dt,
    );

    // Derin yıpranma: ölümcül bölgelerde savaş içinde can sızdırır
    if (danger >= 2.6 && inCombat && !resting) {
      player.bleedAcc = (player.bleedAcc || 0) + dt * 0.9;
      if (player.bleedAcc >= 1) {
        const tick = Math.floor(player.bleedAcc);
        player.bleedAcc -= tick;
        this.damagePlayer(tick * (1 + (danger - 2.6) * 3), null, { silent: true, noCombat: true });
        this.addFloatingText(player.x, player.y - 52, `${tick * 2}`, '#f97316', false);
      }
    } else {
      player.bleedAcc = 0;
    }

    this.updateCamera(dt);
  }

  /** Shift: kısa atılma. Sırasında gelen hasar sıyrılır. */
  tryDash() {
    const player = this.player;
    if (!player || player.dead || player.dash) return false;
    if ((player.dashCd || 0) > 0) return false;
    if (isStunned(player, this.time)) return false;
    // Kaçış her zaman öncelikli: kilidi beklemeden savuruşu keser.
    cancelSwing(player, { force: true });

    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (dx === 0 && dy === 0) {
      const aim = Number.isFinite(player.aimAngle) ? player.aimAngle : (player.facing > 0 ? 0 : Math.PI);
      dx = Math.cos(aim);
      dy = Math.sin(aim);
    }
    const length = Math.hypot(dx, dy) || 1;
    player.dash = { x: dx / length, y: dy / length, time: 0.16, iframe: 0.26 };
    player.dashCd = 2.4;
    player.moveTarget = null;
    if (Math.abs(dx) > 0.2) player.facing = dx > 0 ? 1 : -1;
    this.addFx({ type: 'nova', x: player.x, y: player.y, radius: 26, color: '#7dd3fc', life: 0.26 });
    playSfx('dash');
    return true;
  }

  /** Sahne zeminine uygun toz rengi. */
  groundDustColor() {
    return {
      town: '#9fb3c3', forest: '#8fae86', ruins: '#a89cc4', ash: '#caa287',
      frost: '#dbe9f4', sanctum: '#b6a6d8', krypt: '#8e93b8',
    }[this.sceneId] || '#a9bcca';
  }

  updateDash(player, dt) {
    const dash = player.dash;
    dash.time = Math.max(0, dash.time - dt);
    dash.iframe = Math.max(0, dash.iframe - dt);
    const step = 640 * dt;
    const moved = moveWithCollision(player.x, player.y, dash.x * step, dash.y * step, 12);
    player.vx = (player.vx || 0) * 0.4 + ((moved.x - player.x) / dt) * 0.6;
    player.vy = (player.vy || 0) * 0.4 + ((moved.y - player.y) / dt) * 0.6;
    player.x = clamp(moved.x, 24, MAP.w - 24);
    player.y = clamp(moved.y, 24, MAP.h - 24);
    if (moved.blocked) dash.time = 0;

    this.dashDust = (this.dashDust || 0) - dt;
    if (this.dashDust <= 0) {
      this.dashDust = 0.035;
      this.addFx({ type: 'dust', x: player.x, y: player.y + 1, color: this.groundDustColor(), seed: rand(0, 6), life: 0.4 });
    }
    if (dash.time <= 0) player.dash = null;
  }

  moveToward(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const moved = moveWithCollision(player.x, player.y, (dx / d) * speed * dt, (dy / d) * speed * dt, 12);
    player.vx = (moved.x - player.x) / dt;
    player.vy = (moved.y - player.y) / dt;
    player.x = moved.x;
    player.y = moved.y;
    if (moved.blocked) this.onBlocked(moved.bump);
    if (Math.abs(dx) > 2) player.facing = dx > 0 ? 1 : -1;
  }

  onBlocked(bump) {
    const player = this.player;
    if (!player) return;
    player.bumpTimer = 0.22;
    if (this.bumpCooldown > 0) return;
    this.bumpCooldown = 0.32;
    if (bump) {
      this.bump = { x: bump.x, y: bump.y, life: 0.4, maxLife: 0.4 };
      this.addFx({ type: 'hit', x: bump.x, y: bump.y, color: '#cbd5e1', seed: rand(0, 6), life: 0.28 });
    }
  }

  updateMonsters(dt) {
    const run = this.dungeon?.run;
    if (run && this.monsters.some((monster) => monster.runId && monster.runId !== run.runId)) {
      // Zindan dışına sızan yaratıkları temizle; dizi yalnızca gerçekten
      // sızıntı varsa yeniden üretilir (her karede allocation yok).
      this.monsters = this.monsters.filter((monster) => !monster.runId || monster.runId === run.runId);
    }
    const player = this.player;
    const px = player?.x ?? 0;
    const py = player?.y ?? 0;
    const cullSq = 1600 * 1600;
    for (const monster of this.monsters) {
      // Diğer haritaların yaratıkları güncellenmez (görünmez ve maliyetsiz).
      if (monster.sceneId && monster.sceneId !== this.sceneId) continue;
      if (monster.runId && !run) continue;
      // Çok uzaktaki sakin yaratıklar için ağır AI hesabı atlanır; boss'lar
      // ve aggro'lu yaratıklar her zaman güncellenir.
      if (!monster.boss && !monster.runId && player
        && monster.hp >= monster.maxHp && !(monster.aggroUntil > this.time)
        && (monster.x - px) ** 2 + (monster.y - py) ** 2 > cullSq) continue;
      // AI LOD: 900 px dışındaki sakin yaratıklar 1/7 hızında güncellenir.
      // Konum/animasyon kaybı görünmez; kalabalık av alanlarında CPU düşer.
      if (!monster.boss && !monster.runId && player
        && monster.hp >= monster.maxHp && !(monster.aggroUntil > this.time)
        && (monster.x - px) ** 2 + (monster.y - py) ** 2 > 900 * 900) {
        monster.lodAcc = (monster.lodAcc || 0) + dt;
        if (monster.lodAcc < 0.15) continue;
        const step = monster.lodAcc;
        monster.lodAcc = 0;
        updateMonster(this, monster, step);
        continue;
      }
      updateMonster(this, monster, dt);
    }
  }

  // ---------- Ekonomi olayları ----------
  /**
   * Tek altın girişi: günlük "altın topla" hedefi ve sözleşmeler buradan
   * beslenir. Eskiden yalnızca av ve pazar satışı sayılıyordu; zindan,
   * olay ve eskici geliri hedefleri sessizce eksik bırakıyordu.
   */
  addGold(amount) {
    const player = this.player;
    if (!player) return 0;
    const value = Math.max(0, Math.round(Number(amount) || 0));
    if (!value) return 0;
    player.gold = Math.max(0, Math.round(Number(player.gold) || 0) + value);
    this.trackGold(value);
    return value;
  }

  /** Altın zaten eklendiyse yalnızca hedef sayaçlarını besler. */
  trackGold(amount) {
    const value = Math.max(0, Math.round(Number(amount) || 0));
    if (!value) return 0;
    this.dailies?.bump('gold', value);
    this.contracts?.onGold(value);
    return value;
  }

  onMarketSale(listing, buyer, net = listing.price) {
    this.chat.market(`Satışa koyduğunuz ${listing.item.name} satıldı! +${net} altın (alıcı: ${buyer})`);
    this.ui.toast(`${listing.item.name} satıldı (+${net} altın)`, 'good');
    this.trackGold(net);
    this.hud.refresh();
    this.inventoryUI.render();
    this.marketUI.refresh();
    this.save();
  }

  onPlayerChat(text) {
    if (!text) return;
    if (!chance(0.6)) return;
    const bot = pick(this.bots.bots);
    if (!bot) return;
    setTimeout(() => {
      if (!this.player) return;
      this.chat.bot(`${bot.name}: ${pick(CHAT_REPLIES)}`);
    }, 1200 + Math.random() * 2200);
  }

  /** Sıcak yolda (her avda) disk yazımı yerine kirli bayrak işaretler. */
  markDirty() {
    this.dirty = true;
  }

  save() {
    if (!this.player || this.resetting) return;
    this.dirty = false;
    this.lastSaveAt = this.time;
    if (this.player.progress) {
      this.player.progress.clock = this.clock;
      this.player.progress.dayIndex = this.dayIndex;
      // İn içindeyken kayıt, oyuncuyu inin dışına bırakır; aksi hâlde
      // yeniden yüklemede boş bir in haritası açılırdı.
      this.player.progress.scene = this.sceneId === 'lair'
        ? (this.lairs?.run?.returnPoint?.scene || 'town')
        : this.sceneId;
    }
    const listings = this.market.playerListings().map((listing) => ({
      id: listing.id,
      price: listing.price,
      item: listing.item,
    }));
    // Pazar havuzu/endeksi ve bot ilerlemesi de kayda girer; aksi hâlde her
    // açılışta bot kasası ve parti seviyeleri sıfırlanıyordu.
    const market = this.market.serialize();
    if (this.player.progress) this.player.progress.bots = this.bots.serialize();
    // İn içindeki koordinatlar dış haritada anlamsız; kayda dönüş noktasını yaz.
    const inLair = this.sceneId === 'lair' && this.lairs?.run;
    const livePos = inLair ? { x: this.player.x, y: this.player.y } : null;
    if (inLair) {
      this.player.x = this.lairs.run.returnPoint.x;
      this.player.y = this.lairs.run.returnPoint.y;
    }
    const saved = this.characterSlot
      ? saveSnapshotTo(gmSlotKey(this.characterSlot), this.player, listings, market)
      : saveSnapshot(this.player, listings, market);
    if (livePos) {
      this.player.x = livePos.x;
      this.player.y = livePos.y;
    }
    if (saved === false && saveQuotaExceeded()) this.remindStorageQuota();
  }

  /**
   * Kayıt kotası hatırlatıcısı. Kayıt yazılamadığında oyuncuya dışa aktarma
   * önerilir; 30 saniyede bir tekrarlanır ki sohbet ve bildirimler dolmasın.
   */
  remindStorageQuota() {
    if (this.time - this.lastQuotaWarnAt < 30) return;
    this.lastQuotaWarnAt = this.time;
    const pressure = storagePressure();
    this.ui.toast('Kayıt yazılamadı: tarayıcı depolaması dolu. Ayarlar > Kayıt > Dışa aktar.', 'bad');
    this.chat.system(`[Kayıt] Depolama %${Math.round(pressure.ratio * 100)} dolu. Ayarlar > Kayıt bölümünden dışa aktar.`);
  }

  /** Açılışta depolama %85'i geçtiyse bir kez dışa aktarma önerir. */
  checkStoragePressure() {
    const pressure = storagePressure();
    if (!pressure.warn) return;
    setTimeout(() => {
      if (!this.player) return;
      this.ui.toast(`Depolama %${Math.round(pressure.ratio * 100)} dolu — kaydı dışa aktar.`, 'warn');
      this.chat.system('[Kayıt] Depolama dolmak üzere. Ayarlar > Kayıt > Dışa aktar ile yedek al.');
    }, 2500);
  }

  /**
   * GM karakter geçişi.
   *
   * `slot` "main" ise hesabın ana kaydına, aksi halde sınıf adıyla anılan GM
   * test yuvasına geçer. Geçmeden önce açık karakter kendi yuvasına kaydedilir.
   */
  switchCharacter(slot = 'main') {
    if (!this.player) return { ok: false, message: 'Önce bir karaktere gir.' };
    const targetSlot = slot === 'main' ? null : slot;
    if (this.characterSlot === targetSlot) {
      return { ok: false, message: 'Bu karakter zaten açık.' };
    }
    this.save();

    let player = null;
    let listings = [];
    const entry = targetSlot ? loadSnapshotFullFrom(gmSlotKey(targetSlot)) : loadSnapshotFull();
    if (targetSlot) {
      player = entry ? hydratePlayer(entry.player) : null;
      if (!player) player = this.createGmTestCharacter(targetSlot);
    } else {
      if (!entry) return { ok: false, message: 'Ana karakter kaydı bulunamadı.' };
      player = hydratePlayer(entry.player);
    }
    if (!player) return { ok: false, message: 'Karakter yüklenemedi.' };
    if (Array.isArray(entry?.listings)) listings = entry.listings;
    else if (Array.isArray(entry?.player?.listings)) listings = entry.player.listings;

    closeAllPanels();
    this.running = false;
    this.player = null;
    this.sceneSpawned = new Set();
    this.monsters = [];
    this.fx = [];
    this.floatingTexts = [];
    this.hazards = [];
    this.timed = [];
    this.bump = null;
    this.camShake = null;
    this.interactPrompt = null;
    this.combo = { stacks: 0, until: 0 };
    this.streak = { count: 0, until: 0, best: 0 };
    this.streakMilestones = new Set();
    this.recentDamage = [];
    this.recentHits = [];
    this.revampReady = false;
    this.nextDailyCheck = 0;
    this.start(player, listings, { slot: targetSlot, market: entry?.player?.market });
    return { ok: true, player };
  }

  /** Sınıf başına GM test karakteri: tüm aktif yetenekler açık, 60. seviye. */
  createGmTestCharacter(cls) {
    const clsDef = CLASSES[cls];
    if (!clsDef) return null;
    const player = createPlayer({ name: `GM ${clsDef.name}`, cls });
    player.level = 60;
    player.xp = 0;
    player.gold = 100000;
    player.potions = 30;
    const state = ensureSkills(player);
    const defs = activesFor(cls);
    state.active = {};
    for (const def of defs) state.active[def.id] = 1;
    state.loadout = defs.slice(0, LOADOUT_SIZE).map((def) => def.id);
    recalcStats(player);
    player.hp = player.stats.maxHp;
    player.mana = player.stats.maxMana;
    return player;
  }

  // ---------- Döngü ----------
  loop(now) {
    if (!this.running) return;
    const raw = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = clamp(raw || 0.016, 0.0005, 0.05);

    // Kare ölçümü: debug paneli ve FPS takibi için üstel ortalama.
    this.frameMs = dt * 1000;
    const instantFps = 1 / Math.max(0.0001, dt);
    this.fps = this.fps ? this.fps + (instantFps - this.fps) * 0.08 : instantFps;

    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.4);
    // Ağır vuruşlarda dünya birkaç kare donar: darbe ağırlık kazanır.
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      modelCache.beginFrame();
      renderScene(this.ctx, this);
      requestAnimationFrame(this.boundLoop);
      return;
    }

    const perfOn = this.debugEnabled;
    const updateStart = perfOn ? performance.now() : 0;
    this.update(dt);
    const renderStart = perfOn ? performance.now() : 0;
    modelCache.beginFrame();
    renderScene(this.ctx, this);
    if (perfOn) {
      this.perf.sample(this.frameMs, renderStart - updateStart, performance.now() - renderStart);
    }
    this.debugUI?.update(dt);

    this.minimapTimer -= dt;
    if (this.minimapTimer <= 0) {
      this.minimapTimer = 0.2;
      renderMinimap(this.minimap, this);
    }
    this.worldMapUI?.update(dt);

    requestAnimationFrame(this.boundLoop);
  }
}

// ---------- Görev hedefi yardımcıları (R95): kare başına ayırma yok ----------

/** Hedef noktasını yeniden kullanılan nesneye yazar. */
function questPoint(out, x, y, label) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  out.x = x;
  out.y = y;
  out.label = label;
  return out;
}

/** Hedef aynı sahnedeyse noktayı, değilse o sahneye açılan kapıyı verir. */
function questGatePoint(out, scene, targetScene, x, y, label) {
  if (targetScene === scene) return questPoint(out, x, y, label);
  const portal = PORTALS.find((entry) => entry.target?.scene === targetScene);
  if (!portal) return null;
  out.x = portal.x;
  out.y = portal.y - 14;
  out.label = `${label} · kapı`;
  return out;
}

/** En yakın uygun yaratık: tek geçiş (eskiden `filter` + `sort` idi). */
function nearestQuestMonster(game, player) {
  let best = null;
  let bestDist = Infinity;
  for (const monster of game.monsters) {
    if (monster.dead || !monster.revealed) continue;
    if (monster.sceneId && monster.sceneId !== game.sceneId) continue;
    const d = dist2(player.x, player.y, monster.x, monster.y);
    if (d < bestDist) {
      bestDist = d;
      best = monster;
    }
  }
  return best;
}

/** Bu sahnedeki en yakın keşfedilmemiş nokta: tek geçiş. */
function nearestQuestSite(player, scene) {
  let best = null;
  let bestDist = Infinity;
  for (const site of DISCOVERY_SITES) {
    if ((site.scene || site.region) !== scene) continue;
    if (hasDiscovered(player, site.id)) continue;
    const d = dist2(player.x, player.y, site.x, site.y);
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return best;
}
