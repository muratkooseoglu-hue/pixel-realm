import { createAccount, gmQuickCredentials, loginAccount } from '../systems/accounts.js';

/**
 * Giriş / hesap oluşturma ekranı.
 * Oyuna girmeden önce kullanıcı kendine yerel bir hesap açar.
 */
export class AccountUI {
  constructor({ onAuthed }) {
    this.root = document.getElementById('account-screen');
    this.tabs = document.querySelectorAll('#account-tabs button');
    this.form = document.getElementById('account-form');
    this.userInput = document.getElementById('account-user');
    this.passInput = document.getElementById('account-pass');
    this.pass2Input = document.getElementById('account-pass2');
    this.pass2Field = document.getElementById('account-pass2-field');
    this.submitButton = document.getElementById('account-submit');
    this.errorEl = document.getElementById('account-error');
    this.noteEl = document.getElementById('account-note');
    this.titleEl = document.getElementById('account-title');
    this.gmButton = document.getElementById('account-gm');
    this.onAuthed = onAuthed;
    this.mode = 'login';
    this.busy = false;

    this.tabs.forEach((button) => {
      button.addEventListener('click', () => this.setMode(button.dataset.mode));
    });
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.submit();
    });
    this.gmButton?.addEventListener('click', () => this.quickGmLogin());
    this.setMode('login');
  }

  setMode(mode) {
    this.mode = mode === 'register' ? 'register' : 'login';
    const registering = this.mode === 'register';
    this.tabs.forEach((button) => {
      button.classList.toggle('active', button.dataset.mode === this.mode);
    });
    this.titleEl.textContent = registering ? 'Hesap Oluştur' : 'Giriş Yap';
    this.submitButton.textContent = registering ? 'Hesabı Oluştur' : 'Giriş Yap';
    this.pass2Field.classList.toggle('hidden', !registering);
    this.noteEl.textContent = registering
      ? 'Hesabın ve karakterin bu tarayıcıda saklanır. Şifreni unutma.'
      : 'Hesabın yoksa "Hesap Oluştur" sekmesine geç.';
    this.hideError();
    this.userInput.focus();
  }

  showError(message) {
    this.errorEl.textContent = message;
    this.errorEl.classList.remove('hidden');
  }

  hideError() {
    this.errorEl.classList.add('hidden');
    this.errorEl.textContent = '';
  }

  async submit() {
    if (this.busy) return;
    const user = this.userInput.value.trim();
    const password = this.passInput.value;
    if (this.mode === 'register' && password !== this.pass2Input.value) {
      this.showError('Şifreler birbiriyle uyuşmuyor.');
      return;
    }
    this.busy = true;
    this.submitButton.disabled = true;
    this.hideError();
    try {
      const result = this.mode === 'register'
        ? await createAccount({ user, password })
        : await loginAccount({ user, password });
      if (!result.ok) {
        this.showError(result.message || 'İşlem tamamlanamadı.');
        return;
      }
      this.hide();
      this.onAuthed?.({ user: result.user });
    } finally {
      this.busy = false;
      this.submitButton.disabled = false;
    }
  }

  /** Tek tıkla GM hesabı: yoksa gm1234 şifresiyle oluşturur, varsa giriş yapar. */
  async quickGmLogin() {
    if (this.busy) return;
    const { user, password } = gmQuickCredentials();
    this.userInput.value = user;
    this.passInput.value = password;
    this.pass2Input.value = password;
    this.hideError();
    this.busy = true;
    this.submitButton.disabled = true;
    if (this.gmButton) this.gmButton.disabled = true;
    try {
      let result = await createAccount({ user, password });
      if (!result.ok) result = await loginAccount({ user, password });
      if (!result.ok) {
        this.showError(`GM hesabı açılamadı: ${result.message || 'bilinmeyen hata'}`);
        return;
      }
      this.hide();
      this.onAuthed?.({ user: result.user });
    } finally {
      this.busy = false;
      this.submitButton.disabled = false;
      if (this.gmButton) this.gmButton.disabled = false;
    }
  }

  show() {
    this.root?.classList.remove('hidden');
    setTimeout(() => this.userInput?.focus(), 80);
  }

  hide() {
    this.root?.classList.add('hidden');
  }
}
