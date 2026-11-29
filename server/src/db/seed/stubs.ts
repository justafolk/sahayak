import type Database from 'better-sqlite3';
import { SEED_TIMESTAMP, insertCard, insertCompany, insertRules } from './helpers.js';

/**
 * Seed WashWell (washing machine) and TaskNest (SaaS) stub companies.
 */
export function seedStubCompanies(db: Database.Database): void {
  // WashWell
  insertCompany(db, {
    id: 'comp_washwell',
    name: 'WashWell Appliances',
    slug: 'washwell',
    domain: 'Home Appliances (Washing Machines)',
    tone: 'warm, clear, practical',
    hours: { start: '09:00', end: '20:00', tz: 'IST', note: 'Technician dispatch 09:00-20:00 IST' },
    escalationContacts: [{ name: 'Vikram Joshi', role: 'Appliance Service Lead', phone: '+91-98200-22101' }],
    status: 'live',
  });

  db.prepare(
    `INSERT INTO products (id, company_id, name, model_codes_json, category, image_hint)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    'prod_ww_pro7',
    'comp_washwell',
    'WashWell Pro 7kg Front Load',
    JSON.stringify(['WW-PRO7', 'PRO 7', 'WW700']),
    'washing_machine',
    'Front-load washer with digital LED error display',
  );

  db.prepare(
    `INSERT INTO documents (id, company_id, title, kind, pages, status, ingested_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run('doc_ww_guide', 'comp_washwell', 'WashWell Quick Guide', 'guide', 8, 'extracted', SEED_TIMESTAMP);

  const wwCards = [
    {
      id: 'card_ww_prod',
      type: 'product' as const,
      title: 'Product: WashWell Pro 7kg',
      fields: { model: 'WW-PRO7', aliases: ['WW700', 'Pro 7'] },
      page: 1,
      snippet: 'WashWell Pro 7kg Front Load Automatic Washing Machine.',
    },
    {
      id: 'card_ww_e3',
      type: 'error_code' as const,
      title: 'Error E3: Drain blockage',
      fields: { code: 'E3', meaning: 'Drain pump or coin-trap filter blocked', action: 'clean_drain_filter' },
      page: 4,
      snippet: 'E3 indicates slow or blocked water drainage; clean the lower front coin trap.',
    },
    {
      id: 'card_ww_ue',
      type: 'error_code' as const,
      title: 'Error UE: Unbalanced load',
      fields: { code: 'UE', meaning: 'Clothes bunched on one side of drum', action: 'redistribute_laundry' },
      page: 4,
      snippet: 'UE appears when spin load is uneven; pause and redistribute laundry evenly.',
    },
    {
      id: 'card_ww_flow_e3',
      type: 'fix_flow' as const,
      title: 'Fix Flow: clean_drain_filter',
      fields: {
        flowKey: 'clean_drain_filter',
        needs_confirmation: false,
        steps: [
          {
            en: 'Place a shallow tray under the bottom-right flap, open the coin trap slowly, and clear any lint.',
            hi: 'नीचे दाईं ओर के फ्लैप के नीचे एक ट्रे रखें, कॉइन ट्रैप खोलें और फंसा हुआ कचरा साफ करें।',
            mr: 'खालच्या उजव्या फ्लॅपखाली ट्रे ठेवा, कॉइन ट्रॅप हळू उघडा आणि अडकलेला कचरा साफ करा.',
          },
        ],
      },
      page: 5,
      snippet: 'Drain residual water via emergency hose before unscrewing coin trap.',
    },
    {
      id: 'card_ww_esc_leak',
      type: 'escalation_rule' as const,
      title: 'Escalation: Water leak or motor fault',
      fields: { category: 'safety', target: 'Appliance Technician' },
      page: 6,
      snippet: 'Escalate immediately if water leaks from underneath or burning smell is reported.',
    },
  ];

  for (const c of wwCards) {
    insertCard(db, {
      id: c.id,
      companyId: 'comp_washwell',
      productId: 'prod_ww_pro7',
      type: c.type,
      title: c.title,
      fields: c.fields,
      sourceDocId: 'doc_ww_guide',
      sourcePage: c.page,
      snippet: c.snippet,
      status: 'verified',
      approver: 'Vikram Joshi',
    });
  }

  insertRules(db, 'comp_washwell', {
    ai_may_resolve_alone: ['error_lookup', 'drain_filter', 'load_balance'],
    always_escalate: ['billing', 'refund', 'safety', 'angry_customer'],
    tone: 'warm, clear, practical',
    hours: '09:00-20:00 IST',
    escalation_contacts: [{ name: 'Vikram Joshi', role: 'Appliance Service Lead', phone: '+91-98200-22101' }],
    max_failed_understandings: 2,
    silence_seconds: 6,
  });

  // TaskNest
  insertCompany(db, {
    id: 'comp_tasknest',
    name: 'TaskNest SaaS',
    slug: 'tasknest',
    domain: 'Team Productivity SaaS',
    tone: 'friendly, concise, helpful',
    hours: { start: '09:00', end: '21:00', tz: 'IST', note: 'Customer success 09:00-21:00 IST' },
    escalationContacts: [{ name: 'Meera Iyer', role: 'SaaS Support Lead', phone: '+91-98200-33101' }],
    status: 'live',
  });

  db.prepare(
    `INSERT INTO products (id, company_id, name, model_codes_json, category, image_hint)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    'prod_tn_web',
    'comp_tasknest',
    'TaskNest Workspace App',
    JSON.stringify(['TaskNest', 'TN-WEB', 'v4.2']),
    'saas_app',
    'Web and desktop app with sync status indicator in top-right',
  );

  db.prepare(
    `INSERT INTO documents (id, company_id, title, kind, pages, status, ingested_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run('doc_tn_faq', 'comp_tasknest', 'TaskNest Help Center FAQ', 'faq', 5, 'extracted', SEED_TIMESTAMP);

  const tnCards = [
    {
      id: 'card_tn_prod',
      type: 'product' as const,
      title: 'Product: TaskNest Workspace v4.2',
      fields: { model: 'v4.2', platform: 'Web / Desktop' },
      page: 1,
      snippet: 'TaskNest Workspace v4.2 with offline-first sync queue.',
    },
    {
      id: 'card_tn_login',
      type: 'fix_flow' as const,
      title: "Fix Flow: Can't log in",
      fields: {
        flowKey: 'cant_login',
        needs_confirmation: false,
        steps: [
          {
            en: 'Click "Reset SSO Session" on the login page and sign in again with your work email.',
            hi: 'लॉगिन पेज पर "Reset SSO Session" पर क्लिक करें और अपने वर्क ईमेल से दोबारा साइन इन करें।',
            mr: 'लॉगिन पेजवर "Reset SSO Session" वर क्लिक करा आणि तुमच्या वर्क ईमेलने पुन्हा साइन इन करा.',
          },
        ],
      },
      page: 2,
      snippet: 'Stale SSO tokens are cleared via Reset SSO Session.',
    },
    {
      id: 'card_tn_sync',
      type: 'fix_flow' as const,
      title: 'Fix Flow: Sync stuck',
      fields: {
        flowKey: 'sync_stuck',
        needs_confirmation: false,
        steps: [
          {
            en: 'Open Settings -> Offline Queue and click "Retry Pending Sync".',
            hi: 'Settings -> Offline Queue खोलें और "Retry Pending Sync" पर क्लिक करें।',
            mr: 'Settings -> Offline Queue उघडा आणि "Retry Pending Sync" वर क्लिक करा.',
          },
        ],
      },
      page: 3,
      snippet: 'Offline Queue retry flushes stalled local mutations without data loss.',
    },
    {
      id: 'card_tn_version',
      type: 'indicator' as const,
      title: 'App Version & Sync Badge',
      fields: { state: 'Sync amber badge', meaning: 'Pending local queue items', action: 'sync_stuck' },
      page: 4,
      snippet: 'An amber sync badge in the header indicates pending offline mutations.',
    },
    {
      id: 'card_tn_esc_billing',
      type: 'escalation_rule' as const,
      title: 'Escalation: Workspace Billing & Seats',
      fields: { category: 'billing', target: 'Account Manager' },
      page: 5,
      snippet: 'Seat upgrades, invoices, and refunds must be escalated to Account Management.',
    },
  ];

  for (const c of tnCards) {
    insertCard(db, {
      id: c.id,
      companyId: 'comp_tasknest',
      productId: 'prod_tn_web',
      type: c.type,
      title: c.title,
      fields: c.fields,
      sourceDocId: 'doc_tn_faq',
      sourcePage: c.page,
      snippet: c.snippet,
      status: 'verified',
      approver: 'Meera Iyer',
    });
  }

  insertRules(db, 'comp_tasknest', {
    ai_may_resolve_alone: ['login_help', 'sync_retry', 'version_check'],
    always_escalate: ['billing', 'refund', 'angry_customer', 'legal'],
    tone: 'friendly, concise, helpful',
    hours: '09:00-21:00 IST',
    escalation_contacts: [{ name: 'Meera Iyer', role: 'SaaS Support Lead', phone: '+91-98200-33101' }],
    max_failed_understandings: 2,
    silence_seconds: 6,
  });
}

/**
 * Seed the 9 demo_photos entries used in keyless vision mode.
 */
export function seedDemoPhotos(db: Database.Database): void {
  const photos = [
    {
      id: 'router_label',
      filename: 'router_label.svg',
      phash: '1010101010101010101010101010101010101010101010101010101010101010',
      kind: 'label',
      result: {
        quality: 'ok',
        summary: {
          en: 'Router label reads Model HX-200.',
          hi: 'राउटर लेबल पर मॉडल HX-200 लिखा है।',
          mr: 'राउटरच्या लेबलवर मॉडेल HX-200 दिसत आहे.',
        },
        facts: [{ key: 'MODEL', value: 'HX-200', confidence: 0.96, bbox: [40, 40, 220, 90] }],
        kbRefs: ['card_nb_product_hx200'],
      },
    },
    {
      id: 'router_internet_red',
      filename: 'router_internet_red.svg',
      phash: '1100110011001100110011001100110011001100110011001100110011001100',
      kind: 'leds',
      result: {
        quality: 'ok',
        summary: {
          en: 'PON is steady green, LOS is off, and INTERNET is steady red.',
          hi: 'PON लाइट हरी है, LOS बंद है, और INTERNET लाइट लाल है।',
          mr: 'PON दिवा हिरवा आहे, LOS बंद आहे, आणि INTERNET दिवा लाल आहे.',
        },
        facts: [
          { key: 'PON', value: 'green_steady', confidence: 0.94, bbox: [80, 110, 24, 24] },
          { key: 'LOS', value: 'off', confidence: 0.93, bbox: [120, 110, 24, 24] },
          { key: 'INTERNET', value: 'red_steady', confidence: 0.92, bbox: [240, 110, 24, 24] },
        ],
        kbRefs: ['card_nb_ind_internet'],
      },
    },
    {
      id: 'router_los_red',
      filename: 'router_los_red.svg',
      phash: '1111000011110000111100001111000011110000111100001111000011110000',
      kind: 'leds',
      result: {
        quality: 'ok',
        summary: {
          en: 'LOS light is steady red.',
          hi: 'LOS लाइट लगातार लाल जल रही है।',
          mr: 'LOS दिवा लाल आणि स्थिर दिसतोय.',
        },
        facts: [{ key: 'LOS', value: 'red_steady', confidence: 0.95, bbox: [120, 110, 24, 24] }],
        kbRefs: ['card_nb_ind_los'],
      },
    },
    {
      id: 'router_pon_blinking',
      filename: 'router_pon_blinking.svg',
      phash: '0011001100110011001100110011001100110011001100110011001100110011',
      kind: 'leds',
      result: {
        quality: 'ok',
        summary: {
          en: 'PON light is blinking green.',
          hi: 'PON लाइट हरी चमक रही है।',
          mr: 'PON दिवा हिरवा लुकलुकत आहे.',
        },
        facts: [{ key: 'PON', value: 'green_blinking', confidence: 0.9, bbox: [80, 110, 24, 24] }],
        kbRefs: ['card_nb_ind_pon'],
      },
    },
    {
      id: 'router_normal',
      filename: 'router_normal.svg',
      phash: '0101010101010101010101010101010101010101010101010101010101010101',
      kind: 'leds',
      result: {
        quality: 'ok',
        summary: {
          en: 'All indicator lights are green and LOS is off.',
          hi: 'सभी इंडिकेटर लाइट्स हरी हैं और LOS बंद है।',
          mr: 'सर्व दिवे हिरवे आहेत आणि LOS बंद आहे.',
        },
        facts: [
          { key: 'POWER', value: 'green_steady', confidence: 0.95, bbox: [40, 110, 24, 24] },
          { key: 'PON', value: 'green_steady', confidence: 0.95, bbox: [80, 110, 24, 24] },
          { key: 'INTERNET', value: 'green_steady', confidence: 0.94, bbox: [240, 110, 24, 24] },
        ],
        kbRefs: ['card_nb_ind_allgreen'],
      },
    },
    {
      id: 'router_blurry',
      filename: 'router_blurry.svg',
      phash: '0000111100001111000011110000111100001111000011110000111100001111',
      kind: 'blurry',
      result: {
        quality: 'blurry',
        summary: {
          en: 'Image is too blurry to read the indicator lights.',
          hi: 'तस्वीर धुंधली है, लाइट्स साफ नहीं दिख रही हैं।',
          mr: 'फोटो अस्पष्ट आहे, दिवे स्पष्ट दिसत नाहीत.',
        },
        facts: [],
        kbRefs: [],
      },
    },
    {
      id: 'dth_no_signal',
      filename: 'dth_no_signal.svg',
      phash: '1110001110001110001110001110001110001110001110001110001110001110',
      kind: 'screen',
      result: {
        quality: 'ok',
        summary: {
          en: 'DTH screen shows No Signal.',
          hi: 'DTH स्क्रीन पर No Signal दिख रहा है।',
          mr: 'DTH स्क्रीनवर No Signal दिसत आहे.',
        },
        facts: [{ key: 'DTH_STATUS', value: 'no_signal', confidence: 0.91, bbox: [60, 60, 180, 80] }],
        kbRefs: [],
      },
    },
    {
      id: 'washer_e3',
      filename: 'washer_e3.svg',
      phash: '1001100110011001100110011001100110011001100110011001100110011001',
      kind: 'display',
      result: {
        quality: 'ok',
        summary: {
          en: 'WashWell display shows error code E3.',
          hi: 'WashWell डिस्प्ले पर E3 एरर दिख रहा है।',
          mr: 'WashWell डिस्प्लेवर E3 एरर दिसत आहे.',
        },
        facts: [{ key: 'ERROR_CODE', value: 'E3', confidence: 0.94, bbox: [100, 60, 80, 40] }],
        kbRefs: ['card_ww_e3'],
      },
    },
    {
      id: 'tasknest_sync_error',
      filename: 'tasknest_sync_error.svg',
      phash: '0110011001100110011001100110011001100110011001100110011001100110',
      kind: 'screen',
      result: {
        quality: 'ok',
        summary: {
          en: 'TaskNest header shows an amber sync badge.',
          hi: 'TaskNest हेडर में पीला सिंक बैज दिख रहा है।',
          mr: 'TaskNest हेडरमध्ये पिवळा सिंक बॅज दिसत आहे.',
        },
        facts: [{ key: 'SYNC_BADGE', value: 'amber', confidence: 0.92, bbox: [200, 20, 60, 28] }],
        kbRefs: ['card_tn_version'],
      },
    },
  ];

  const stmt = db.prepare(
    `INSERT INTO demo_photos (id, filename, phash, kind, result_json) VALUES (?, ?, ?, ?, ?)`,
  );
  for (const p of photos) {
    stmt.run(p.id, p.filename, p.phash, p.kind, JSON.stringify(p.result));
  }
}
