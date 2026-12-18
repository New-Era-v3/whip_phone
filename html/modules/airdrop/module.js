// AirDrop (Dec 1): a hidden app, never on the home screen. It only answers the buttons on an AirDrop offer's capsule
// (server/airdrop.lua sends the capsule): Accept takes the photo or the contact onto this SIM, Decline turns it down.
// Sending is done where the thing is: Gallery (a photo) and Phone (a contact).
(() => {
  const GLYPH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="2.2"/><path d="M8.2 15.8a5.4 5.4 0 0 1 0-7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M5.3 18.7a9.5 9.5 0 0 1 0-13.4M18.7 5.3a9.5 9.5 0 0 1 0 13.4"/></svg>';
  WhipPhone.module({
    id: 'airdrop', name: 'AirDrop', version: '1.0.0', order: 998, hidden: true, icon: GLYPH,
    state: () => ({}),
    render: () => '',
    actions: {
      async accept(app, d) {
        app.dismiss('offer' + d.offer);
        try {
          const r = await app.request('accept', { offer: +d.offer });
          app.toast(r && r.kind === 'photo' ? 'Saved to Gallery' : 'Saved to Contacts');
        } catch (e) { app.toast((e && e.reason) || 'That AirDrop is gone'); }
      },
      async decline(app, d) {
        app.dismiss('offer' + d.offer);
        try { await app.request('decline', { offer: +d.offer }); } catch (e) { /* gone already */ }
      },
    },
  });
})();
