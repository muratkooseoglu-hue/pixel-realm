export const CLASSES = {
  warrior: {
    id: 'warrior',
    name: 'Savaşçı',
    role: 'Yakın menzil · Tank · Öfke',
    icon: '⚔',
    iconName: 'sword',
    color: '#fb923c',
    desc: 'Ağır zırhın ve çeliğin gücü. Ön safta durur, darbeleri göğüsler; kılıç ya da balta kuşanır.',
    strength: 'En yüksek can ve zırh, savaş narası ile öfke kazanır.',
    weakness: 'Menzilli baskıya karşı mesafeyi kendisi kapatmak zorunda.',
    hp: 190,
    hpPerLevel: 20,
    mana: 40,
    manaPerLevel: 5,
    attack: 14,
    attackPerLevel: 2.4,
    armor: 9,
    armorPerLevel: 0.9,
    crit: 5,
    attackInterval: 1.15,
    range: 58,
    armorType: 'heavy',
    weaponKinds: ['sword', 'axe'],
    weaponLabel: 'Kılıç / Balta',
    armorLabel: 'Ağır Zırh',
    abilities: [
      {
        id: 'heavy_strike', name: 'Ağır Darbe', icon: '💥', iconName: 'sword', cd: 6, mana: 12,
        desc: 'Hedefe %240 silah hasarı indirir ve 0.6 sn sersemletir.',
      },
      {
        id: 'whirlwind', name: 'Dönen Kılıç', icon: '🌀', iconName: 'storm', cd: 9, mana: 18,
        desc: 'Çevrendeki tüm yaratıklara %135 hasar verir, her isabet öfke yükü kazandırır.',
      },
      {
        id: 'warcry', name: 'Savaş Narası', icon: '🔥', iconName: 'flame', cd: 24, mana: 20,
        desc: 'Canının %22 kadarını yeniler; 8 sn boyunca saldırı %35, zırh +20 artar.',
      },
    ],
  },
  ranger: {
    id: 'ranger',
    name: 'Okçu',
    role: 'Uzak menzil · Kritik · Kaçış',
    icon: '🏹',
    iconName: 'bow',
    color: '#4ade80',
    desc: 'Hızlı ve ölümcül. Kritik vuruşlarla ve zehirle düşmanı yıpratır; yay, arbalet ve hançer kuşanır.',
    strength: 'En yüksek kritik ve menzil, en hızlı saldırı aralığı.',
    weakness: 'Canı ve zırhı düşük; sıkıştığında hızla erir.',
    hp: 120,
    hpPerLevel: 10,
    mana: 70,
    manaPerLevel: 7,
    attack: 12,
    attackPerLevel: 2.15,
    armor: 4,
    armorPerLevel: 0.5,
    crit: 24,
    attackInterval: 0.82,
    range: 320,
    armorType: 'leather',
    weaponKinds: ['bow', 'crossbow', 'dagger'],
    weaponLabel: 'Yay / Arbalet / Hançer',
    armorLabel: 'Deri Zırh',
    abilities: [
      {
        id: 'poison_arrow', name: 'Zehirli Ok', icon: '☠', iconName: 'skull', cd: 5, mana: 10,
        desc: 'Hedefe %150 hasar verir, 5 sn boyunca zehir uygular.',
      },
      {
        id: 'volley', name: 'Çoklu Ok', icon: '🎯', iconName: 'crit', cd: 8, mana: 16,
        desc: 'Hedefe %160, çevresindeki yaratıklara %90 hasar verir.',
      },
      {
        id: 'windstep', name: 'Rüzgar Adımı', icon: '💨', iconName: 'move', cd: 18, mana: 14,
        desc: '6 sn boyunca hız %40, kritik +25; 3 sn boyunca gelen hasar %25 azalır.',
      },
    ],
  },
  mage: {
    id: 'mage',
    name: 'Büyücü',
    role: 'Uzak menzil · Alan · Patlama',
    icon: '✨',
    iconName: 'staff',
    color: '#a78bfa',
    desc: 'Mana ve büyü ustası. Ateş ve buzla alanı kontrol eder; asa ve küre kuşanır.',
    strength: 'En yüksek büyü hasarı, alan kontrolü ve kalkan.',
    weakness: 'Fiziksel savunması çok düşük; mana yönetimi zorunlu.',
    hp: 102,
    hpPerLevel: 8.5,
    mana: 165,
    manaPerLevel: 13,
    attack: 18,
    attackPerLevel: 3.2,
    armor: 3,
    armorPerLevel: 0.45,
    crit: 10,
    attackInterval: 1.28,
    range: 300,
    armorType: 'cloth',
    weaponKinds: ['staff', 'orb'],
    weaponLabel: 'Asa / Küre',
    armorLabel: 'Cübbe',
    abilities: [
      {
        id: 'fireball', name: 'Ateş Topu', icon: '🔥', iconName: 'flame', cd: 5, mana: 16,
        desc: 'Hedefe %230 hasar verir, 4 sn boyunca yanma uygular.',
      },
      {
        id: 'frost_nova', name: 'Buz Novası', icon: '❄', iconName: 'storm', cd: 10, mana: 24,
        desc: 'Çevrendeki yaratıklara %120 hasar verir ve 4 sn yavaşlatır.',
      },
      {
        id: 'arcane_lance', name: 'Arkan Mızrağı', icon: '🔮', iconName: 'sparkle', cd: 9, mana: 22,
        desc: 'Hedefi delip geçen mızrak: %300 hasar; arkasındaki düşman %120 alır.',
      },
    ],
  },
  healer: {
    id: 'healer',
    name: 'Şifacı',
    role: 'Orta menzil · Destek · Arındırma',
    icon: '✨',
    iconName: 'mace',
    color: '#5eead4',
    desc: 'Kutsal ışıkla yaralar ve dostlarını ayakta tutar. Topuz ya da kutsal emanet taşır, cübbe giyer.',
    strength: 'En güçlü iyileştirme, kalkan ve arındırma; hibrit kutsal hasar.',
    weakness: 'Tek başına kalabalık hedeflerde sabır ve mana yönetimi ister.',
    hp: 150,
    hpPerLevel: 12.5,
    mana: 175,
    manaPerLevel: 14,
    attack: 11,
    attackPerLevel: 2.3,
    armor: 5,
    armorPerLevel: 0.6,
    crit: 8,
    attackInterval: 1.12,
    range: 270,
    armorType: 'cloth',
    weaponKinds: ['mace', 'relic'],
    weaponLabel: 'Topuz / Emanet',
    armorLabel: 'Cübbe',
    abilities: [
      {
        id: 'holy_bolt', name: 'Kutsal Işın', icon: '🌟', iconName: 'sparkle', cd: 5, mana: 13,
        desc: 'Hedefe %200 hasar verir, canının %4 kadarını yeniler.',
      },
      {
        id: 'heal_touch', name: 'Şifa Dokunuşu', icon: '💚', iconName: 'heart', cd: 6, mana: 20,
        desc: 'En çok yaralı grup üyesini (kendin dahil) %30 + saldırı gücünün %65\'i kadar iyileştirir.',
      },
      {
        id: 'sanctuary', name: 'Kutsal Alan', icon: '🌿', iconName: 'shield', cd: 22, mana: 32,
        desc: 'Grup üyelerini %16 iyileştirir, 8 sn +25 zırh verir ve olumsuz etkileri temizler.',
      },
    ],
  },
};

export const CLASS_LIST = ['warrior', 'ranger', 'mage', 'healer'];

export function xpNeeded(level) {
  // 60 seviyelik eğri: eski 1.5 üssü, Sv50-60'ta seviye başına ~6 öldürmeye
  // düşüyordu ve 13 ekipman kademesini anlamsız hızlı geçiriyordu.
  return Math.floor(90 * Math.pow(level, 1.7) + 60 * level);
}

export function classRequirementText(item) {
  if (!item) return '';
  if (item.slot === 'weapon' && item.classReq) return CLASSES[item.classReq].name;
  if (item.armorType) {
    const cls = item.armorType === 'heavy' ? 'warrior' : item.armorType === 'leather' ? 'ranger' : 'mage';
    return CLASSES[cls].name;
  }
  return '';
}

/**
 * Seviye şartı: eşya "Sv 30" diyorsa 30. seviyeden önce kuşanılamaz.
 * Kademe tablosu (`TIER_LEVELS`) her parçanın seviyesini taşıdığı için kural
 * eşyanın `level` alanından okunur; kuşanma ve dükkân aynı sonucu kullanır.
 */
export function equipLevelCheck(player, item) {
  const need = Math.max(1, Math.round(Number(item?.level) || 1));
  const have = Math.max(1, Math.round(Number(player?.level) || 1));
  return {
    ok: need <= have,
    level: need,
    need,
    have,
    reason: `Bu eşya Sv ${need} istiyor (sen Sv ${have}).`,
  };
}

export function canEquip(player, item) {
  if (!item) return { ok: false, reason: 'Eşya yok.' };
  const cls = CLASSES[player.cls];
  const levelCheck = equipLevelCheck(player, item);
  const needLevel = levelCheck.need;
  if (!levelCheck.ok) {
    return { ok: false, level: needLevel, reason: levelCheck.reason };
  }
  if (item.slot === 'weapon') {
    if (!cls.weaponKinds.includes(item.kind)) {
      return {
        ok: false,
        level: needLevel,
        reason: `${cls.name} sınıfı ${item.name} kuşanamaz. Sadece ${cls.weaponLabel}.`,
      };
    }
    return { ok: true, level: needLevel };
  }
  if (item.slot === 'ring') return { ok: true, level: needLevel };
  if (item.armorType && item.armorType !== cls.armorType) {
    return {
      ok: false,
      level: needLevel,
      reason: `${cls.name} sınıfı bu zırhı giyemez. Sadece ${cls.armorLabel}.`,
    };
  }
  return { ok: true, level: needLevel };
}
