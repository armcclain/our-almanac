import type { Packet } from '../types';

const SECTIONS: [keyof Packet, string][] = [
  ['starting_early_indoors_instruction', 'Starting indoors'],
  ['transplanting_instructions', 'Transplanting'],
  ['direct_planting', 'Direct sowing'],
  ['thinning_instructions', 'Thinning'],
  ['growing_notes', 'Growing'],
  ['soil_and_water', 'Soil & water'],
  ['nutrient_notes', 'Feeding'],
  ['harvest_notes', 'Harvest'],
];

/** The packet's own words, unedited (typo fixes only — see catalog_clean). */
export function Narrative({ packet: p }: { packet: Packet }) {
  const has = SECTIONS.filter(([k]) => p[k]);
  return (
    <div className="narrative">
      {p.packet_description ? <p className="lede">{p.packet_description}</p>
        : <p className="lede muted">No packet description recorded.</p>}
      {p.notes && <section><h3>Notes</h3><p>{p.notes}</p></section>}
      {p.seed_color_code && <section><h3>Seed color code</h3><span className="colorcode">{p.seed_color_code}</span></section>}
      {has.map(([k, label]) => (
        <section key={k}><h3>{label}</h3><p>{p[k]}</p></section>
      ))}
    </div>
  );
}
