// Chat box: T opens it, Enter sends, Esc closes. Everything is written as plain text.
const $ = (id) => document.getElementById(id), KEEP = 6;

export class Chat {
  /** send(text) returns the text as sent; toggled(open) lets the game stop listening to keys. */
  constructor(send, toggled) {
    this.open = false; this.toggled = toggled;
    const box = $('chatText');
    box.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter' && !e.isComposing) { if (box.value.trim()) send(box.value); this.show(false); }
      else if (e.key === 'Escape') this.show(false);
    });
    box.addEventListener('keyup', (e) => e.stopPropagation());
    box.addEventListener('blur', () => this.show(false));
  }
  show(open) {
    if (open === this.open) return;
    this.open = open; $('chatText').hidden = !open; $('chat').classList.toggle('open', open);
    $('chatText').value = '';
    this.toggled(open);
    if (open && document.body.classList.contains('touch')) $('chatText').focus(); // phones bring the keyboard only right after the touch
    else if (open) setTimeout(() => $('chatText').focus(), 0); else $('chatText').blur(); // after the T itself
  }
  add(name, text) {
    const row = document.createElement('p');
    if (name) { row.translate = false; const b = document.createElement('b'); b.textContent = name + ': '; row.append(b); } else row.className = 'note';
    row.append(text); $('chatLog').append(row);
    while ($('chatLog').children.length > KEEP) $('chatLog').firstChild.remove();
    setTimeout(() => row.classList.add('old'), 12000);
  }
}
