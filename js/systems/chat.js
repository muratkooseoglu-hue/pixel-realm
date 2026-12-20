export class ChatSystem {
  constructor() {
    this.messages = [];
    this.listeners = [];
    this.maxMessages = 120;
  }

  onMessage(listener) {
    this.listeners.push(listener);
  }

  add(text, type = 'system') {
    const message = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      text,
      type,
      time: Date.now(),
    };
    this.messages.push(message);
    if (this.messages.length > this.maxMessages) {
      this.messages.splice(0, this.messages.length - this.maxMessages);
    }
    for (const listener of this.listeners) listener(message);
    return message;
  }

  system(text) { return this.add(text, 'system'); }
  market(text) { return this.add(text, 'market'); }
  level(text) { return this.add(text, 'level'); }
  loot(text) { return this.add(text, 'loot'); }
  player(text) { return this.add(text, 'player'); }
  bot(text) { return this.add(text, 'bot'); }
}
