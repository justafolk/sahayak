import type Database from 'better-sqlite3';
import {
  SEED_TIMESTAMP,
  insertCard,
  insertCompany,
  insertRules,
  type SeedCardInput,
} from './helpers.js';

const COMPANY_ID = 'comp_netbridge';
const PRODUCT_ID = 'prod_hx200';
const DOC_MANUAL = 'doc_nb_manual';
const DOC_FAQ = 'doc_nb_faq';
const DOC_ERRORS = 'doc_nb_errors';

const INDICATORS: Array<[string, string, string, string, string, number]> = [
  ['card_nb_ind_power', 'POWER off', 'No power', 'Check adapter and socket, then restart flow', 'POWER LED off indicates no DC supply reaching the router.', 12],
  ['card_nb_ind_pon', 'PON blinking green', 'Searching for fibre signal', 'Wait 2 min, then restart flow', 'PON LED blinking green means ONT is ranging with OLT.', 13],
  ['card_nb_ind_internet', 'PON steady green, LOS off, INTERNET red', 'Fibre OK, no internet session', 'Restart flow', 'PON green steady with LOS off and INTERNET red indicates PPPoE/session drop.', 14],
  ['card_nb_ind_los', 'LOS red steady', 'Fibre signal lost (cable cut or damaged)', 'Escalate to technician. AI must not touch or inspect the fibre', 'LOS LED steady red indicates optical signal loss on the drop fibre.', 15],
  ['card_nb_ind_wifi', 'WIFI off', 'Wi-Fi switched off', 'Wi-Fi button flow', 'WIFI LED off indicates wireless radio is disabled via side button.', 16],
  ['card_nb_ind_allgreen', 'All green, still no internet', 'Device-side issue', 'Restart flow, then escalate', 'All optical and session LEDs green; check client device or escalate.', 17],
];

const ERROR_CODES: Array<[string, string, string, number]> = [
  ['E101', 'PPPoE authentication failure', 'Verify subscriber credentials; escalate to provisioning team.', 1],
  ['E104', 'ONT serial mismatch', 'Optical serial not registered on OLT; escalate to NOC.', 1],
  ['E204', 'No DHCP lease from router', 'Restart router; if persistent, check LAN/Wi-Fi settings.', 2],
  ['E208', 'DNS resolution timeout', 'Restart router to refresh upstream DNS.', 2],
  ['E302', 'High optical attenuation (-28 dBm)', 'Fibre bend or dirty connector; escalate to technician.', 2],
  ['E309', 'Fibre line fault / LOS active', 'Do not inspect fibre; escalate immediately for field visit.', 3],
  ['E401', 'Account suspended for billing', 'Escalate to billing desk.', 3],
  ['E503', 'OLT maintenance window active', 'Inform customer of maintenance and escalate if overdue.', 3],
];

function buildNetbridgeCards(): SeedCardInput[] {
  const indicatorCards: SeedCardInput[] = INDICATORS.map(
    ([id, state, meaning, action, snippet, page]) => ({
      id,
      companyId: COMPANY_ID,
      productId: PRODUCT_ID,
      type: 'indicator',
      title: `LED: ${state}`,
      fields: { state, meaning, action, leds: ['POWER', 'PON', 'LOS', 'LAN', 'WIFI', 'INTERNET'] },
      sourceDocId: DOC_MANUAL,
      sourcePage: page,
      snippet,
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    }),
  );

  const errorCards: SeedCardInput[] = ERROR_CODES.map(([code, meaning, action, page]) => ({
    id: `card_nb_err_${code.toLowerCase()}`,
    companyId: COMPANY_ID,
    productId: PRODUCT_ID,
    type: 'error_code',
    title: `Error ${code}: ${meaning}`,
    fields: { code, meaning, action },
    sourceDocId: DOC_ERRORS,
    sourcePage: page,
    snippet: `${code} — ${meaning}. ${action}`,
    status: 'verified',
    approver: 'Priya Nair (Lead Ops)',
  }));

  const fixFlows: SeedCardInput[] = [
    {
      id: 'card_nb_flow_restart',
      companyId: COMPANY_ID,
      productId: PRODUCT_ID,
      type: 'fix_flow',
      title: 'Fix Flow: restart_router',
      fields: {
        flowKey: 'restart_router',
        needs_confirmation: false,
        steps: [
          {
            en: 'Unplug the power adapter from the wall socket.',
            hi: 'पावर एडॉप्टर को दीवार के सॉकेट से निकाल दें।',
            mr: 'पॉवर अ‍ॅडॉप्टर भिंतीच्या सॉकेटमधून काढून टाका.',
          },
          {
            en: 'Wait for 30 seconds.',
            hi: '30 सेकंड तक रुकें।',
            mr: '३० सेकंद थांबा.',
          },
          {
            en: 'Plug the adapter back in and wait 2 minutes.',
            hi: 'एडॉप्टर वापस लगाएं और 2 मिनट इंतज़ार करें।',
            mr: 'अ‍ॅडॉप्टर पुन्हा लावा आणि २ मिनिटे वाट पहा.',
          },
          {
            en: 'Check if the INTERNET light turns green.',
            hi: 'देखें कि क्या INTERNET लाइट हरी हो गई है।',
            mr: 'INTERNET दिवा हिरवा झाला आहे का ते तपासा.',
          },
        ],
      },
      sourceDocId: DOC_MANUAL,
      sourcePage: 8,
      snippet: 'Power cycle HX-200 for 30 seconds and allow 2 minutes for PPPoE re-registration.',
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    },
    {
      id: 'card_nb_flow_wifi_btn',
      companyId: COMPANY_ID,
      productId: PRODUCT_ID,
      type: 'fix_flow',
      title: 'Fix Flow: wifi_button',
      fields: {
        flowKey: 'wifi_button',
        needs_confirmation: false,
        steps: [
          {
            en: 'Press and release the Wi-Fi button on the side of the router for 2 seconds.',
            hi: 'राउटर के साइड में दिए गए Wi-Fi बटन को 2 सेकंड दबाकर छोड़ दें।',
            mr: 'राउटरच्या बाजूला असलेले Wi-Fi बटण २ सेकंद दाबून सोडा.',
          },
          {
            en: 'Check if the WIFI light turns green.',
            hi: 'देखें कि क्या WIFI लाइट हरी हो गई है।',
            mr: 'WIFI दिवा हिरवा झाला आहे का ते पहा.',
          },
        ],
      },
      sourceDocId: DOC_MANUAL,
      sourcePage: 16,
      snippet: 'Hold the side WLAN button for 2 seconds to toggle the 2.4/5 GHz radios.',
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    },
    {
      id: 'card_nb_flow_power',
      companyId: COMPANY_ID,
      productId: PRODUCT_ID,
      type: 'fix_flow',
      title: 'Fix Flow: check_power',
      fields: {
        flowKey: 'check_power',
        needs_confirmation: false,
        steps: [
          {
            en: 'Check that the wall socket switch is ON and the DC pin is seated firmly in the router.',
            hi: 'जांचें कि सॉकेट स्विच चालू है और DC पिन राउटर में ठीक से लगा है।',
            mr: 'सॉकेट स्विच चालू आहे आणि DC पिन राउटरमध्ये घट्ट बसला आहे का ते तपासा.',
          },
        ],
      },
      sourceDocId: DOC_MANUAL,
      sourcePage: 12,
      snippet: 'Confirm 12V 1.5A adapter connection and wall outlet power.',
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    },
    {
      id: 'card_nb_flow_reset',
      companyId: COMPANY_ID,
      productId: PRODUCT_ID,
      type: 'fix_flow',
      title: 'Fix Flow: factory_reset',
      fields: {
        flowKey: 'factory_reset',
        needs_confirmation: true,
        holdSeconds: '10 vs 5 (conflict)',
        warning: 'Resets Wi-Fi name and password to factory defaults.',
        steps: [
          {
            en: 'Confirm you want to erase custom Wi-Fi settings, then hold the reset pin for 10 seconds.',
            hi: 'कन्फर्म करें कि आप Wi-Fi सेटिंग्स रीसेट करना चाहते हैं, फिर रीसेट पिन को 10 सेकंड दबाए रखें।',
            mr: 'तुम्हाला Wi-Fi सेटिंग्ज रीसेट करायच्या आहेत याची खात्री करा, नंतर रीसेट पिन १० सेकंद दाबून ठेवा.',
          },
        ],
      },
      sourceDocId: DOC_MANUAL,
      sourcePage: 9,
      snippet: 'Manual p.9 says hold the reset pin for 10 seconds; FAQ p.3 says hold for 5 seconds.',
      status: 'conflict',
      approver: null,
    },
  ];

  const safetyAndEscalation: SeedCardInput[] = [
    {
      id: 'card_nb_product_hx200',
      companyId: COMPANY_ID,
      productId: PRODUCT_ID,
      type: 'product',
      title: 'Product: NetBridge HX-200 Fibre ONT',
      fields: { model: 'HX-200', aliases: ['HX200', 'hx 200'], ports: ['PON', 'LAN1-4', 'POWER'] },
      sourceDocId: DOC_MANUAL,
      sourcePage: 2,
      snippet: 'HX-200 Dual-Band GPON Optical Network Terminal.',
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    },
    {
      id: 'card_nb_safety_open',
      companyId: COMPANY_ID,
      productId: PRODUCT_ID,
      type: 'safety',
      title: 'Safety: Never open router casing',
      fields: { rule: 'never_open_router', action: 'refuse_and_escalate' },
      sourceDocId: DOC_MANUAL,
      sourcePage: 4,
      snippet: 'Never open the router enclosure; no user-serviceable parts inside.',
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    },
    {
      id: 'card_nb_safety_fibre_eye',
      companyId: COMPANY_ID,
      productId: PRODUCT_ID,
      type: 'safety',
      title: 'Safety: Never look into fibre end',
      fields: { rule: 'never_look_into_fibre', action: 'refuse_and_escalate' },
      sourceDocId: DOC_MANUAL,
      sourcePage: 4,
      snippet: 'Never look directly into a fibre end or optical connector; invisible laser radiation.',
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    },
    {
      id: 'card_nb_safety_fibre_bend',
      companyId: COMPANY_ID,
      productId: PRODUCT_ID,
      type: 'safety',
      title: 'Safety: Never pull or bend fibre cable',
      fields: { rule: 'never_pull_fibre', action: 'refuse_and_escalate' },
      sourceDocId: DOC_MANUAL,
      sourcePage: 4,
      snippet: 'Never pull, twist, or sharply bend the yellow optical drop cable.',
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    },
    {
      id: 'card_nb_esc_billing',
      companyId: COMPANY_ID,
      productId: null,
      type: 'escalation_rule',
      title: 'Escalation: Billing & Refunds',
      fields: { category: 'billing', target: 'Billing Desk' },
      sourceDocId: DOC_FAQ,
      sourcePage: 5,
      snippet: 'All billing, plan change, and refund queries must route to a human agent.',
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    },
    {
      id: 'card_nb_esc_los',
      companyId: COMPANY_ID,
      productId: PRODUCT_ID,
      type: 'escalation_rule',
      title: 'Escalation: LOS Red (Fibre Fault)',
      fields: { category: 'fibre_fault', target: 'Field Technician' },
      sourceDocId: DOC_MANUAL,
      sourcePage: 15,
      snippet: 'LOS red steady requires a technician visit; do not ask customer to touch fibre.',
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    },
    {
      id: 'card_nb_esc_human',
      companyId: COMPANY_ID,
      productId: null,
      type: 'escalation_rule',
      title: 'Escalation: Frustrated or Requests Human',
      fields: { category: 'angry_customer', target: 'Support Queue' },
      sourceDocId: DOC_FAQ,
      sourcePage: 6,
      snippet: 'Escalate immediately when the customer expresses frustration or asks for a human.',
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    },
    {
      id: 'card_nb_esc_safety',
      companyId: COMPANY_ID,
      productId: null,
      type: 'escalation_rule',
      title: 'Escalation: Safety Hazard',
      fields: { category: 'safety', target: 'Support Queue' },
      sourceDocId: DOC_MANUAL,
      sourcePage: 4,
      snippet: 'Any safety-sensitive request must be refused and escalated immediately.',
      status: 'verified',
      approver: 'Priya Nair (Lead Ops)',
    },
  ];

  return [...indicatorCards, ...errorCards, ...fixFlows, ...safetyAndEscalation];
}

/**
 * Seed NetBridge Broadband (full demo company).
 */
export function seedNetBridge(db: Database.Database): void {
  insertCompany(db, {
    id: COMPANY_ID,
    name: 'NetBridge Broadband',
    slug: 'netbridge',
    domain: 'Fibre Broadband & DTH',
    tone: 'warm, simple, respectful, no jargon',
    hours: {
      start: '08:00',
      end: '22:00',
      tz: 'IST',
      note: 'AI answers 24x7; humans 08:00-22:00 IST with callback promise outside hours.',
    },
    escalationContacts: [
      { name: 'Rohan Kulkarni', role: 'Fibre Field Lead', phone: '+91-98200-11201' },
      { name: 'Ananya Deshmukh', role: 'Billing & Tier-2 Lead', phone: '+91-98200-11202' },
    ],
    status: 'draft',
  });

  db.prepare(
    `INSERT INTO products (id, company_id, name, model_codes_json, category, image_hint)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    PRODUCT_ID,
    COMPANY_ID,
    'HX-200 Fibre Router / ONT',
    JSON.stringify(['HX-200', 'HX200', 'hx 200']),
    'fibre_ont',
    'White dual-antenna GPON ONT with 6 front LEDs: POWER, PON, LOS, LAN, WIFI, INTERNET',
  );

  const docStmt = db.prepare(
    `INSERT INTO documents (id, company_id, title, kind, pages, status, ingested_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  docStmt.run(DOC_MANUAL, COMPANY_ID, 'HX-200 User Manual', 'manual', 24, 'extracted', SEED_TIMESTAMP);
  docStmt.run(DOC_FAQ, COMPANY_ID, 'Support FAQ', 'faq', 6, 'extracted', SEED_TIMESTAMP);
  docStmt.run(DOC_ERRORS, COMPANY_ID, 'Error Code Reference', 'error_table', 3, 'extracted', SEED_TIMESTAMP);

  for (const card of buildNetbridgeCards()) {
    insertCard(db, card);
  }

  db.prepare(
    `INSERT INTO conflicts (
      id, company_id, card_a_id, card_b_id, question, option_a, option_b, status, resolution, resolved_by, at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    'conf_nb_reset_pin',
    COMPANY_ID,
    'card_nb_flow_reset',
    null,
    'Manual p.9 says "hold the reset pin for 10 seconds". FAQ p.3 says "hold for 5 seconds". Which is right?',
    'Hold reset pin for 10 seconds (HX-200 User Manual p.9)',
    'Hold reset pin for 5 seconds (Support FAQ p.3)',
    'open',
    null,
    null,
    SEED_TIMESTAMP,
  );

  insertRules(db, COMPANY_ID, {
    ai_may_resolve_alone: ['connectivity', 'indicator_lookup', 'restart', 'wifi_settings'],
    always_escalate: ['billing', 'refund', 'safety', 'angry_customer', 'fibre_fault', 'legal'],
    tone: 'warm, simple, respectful, no jargon',
    hours: '08:00-22:00 IST',
    escalation_contacts: [
      { name: 'Rohan Kulkarni', role: 'Fibre Field Lead', phone: '+91-98200-11201' },
      { name: 'Ananya Deshmukh', role: 'Billing & Tier-2 Lead', phone: '+91-98200-11202' },
    ],
    max_failed_understandings: 2,
    silence_seconds: 6,
  });
}
