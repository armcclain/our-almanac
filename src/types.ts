// Keys are the sheet headers in snake_case (see keyOf in lib/parse.ts and Code.gs).
export interface Packet {
  packet_id: string;
  plant_type: string;
  plant_name: string;
  plant_variety: string;
  scientific_name: string;
  notes: string;
  distributor: string;
  packed_for: string;
  location: string;
  binder_location: string;
  packet_description: string;
  seed_color_code: string;
  annual_perennial: string;
  starting_early_indoors_instruction: string;
  transplanting_instructions: string;
  direct_planting: string;
  thinning_instructions: string;
  growing_notes: string;
  planting_window: string;
  sun: string;
  soil_and_water: string;
  nutrient_notes: string;
  depth: string;
  seed_spacing: string;
  plant_spacing: string;
  row_spacing: string;
  days_to_germination: string;
  days_to_harvest: string;
  days_to_harvest_counted_from: string;
  harvest_notes: string;
  bloom_time: string;
  mature_height: string;
  /** Drive thumbnail URL for the uploaded cover (art or photo). Optional. */
  cover_image?: string;
}

/** Frost-relative sowing offsets, in weeks. See the `schedule` tab. */
export interface ScheduleRow {
  packet_id: string;
  indoor_wks_before_lf_min: string;
  indoor_wks_before_lf_max: string;
  transplant_wks_after_lf_min: string;
  transplant_wks_after_lf_max: string;
  direct_wks_from_lf_min: string;
  direct_wks_from_lf_max: string;
  fall_wks_before_ff_min: string;
  fall_wks_before_ff_max: string;
  basis: string;
}

export type PlantingMethod = 'direct' | 'indoor' | 'start';
export type PlantingStatus =
  | 'planned' | 'sown' | 'sprouted' | 'growing' | 'harvesting' | 'done' | 'failed';

export interface Planting {
  planting_id: string;
  packet_id: string;
  year: string;
  location: string;
  method: PlantingMethod | '';
  sow_date: string;          // ISO yyyy-mm-dd
  transplant_date: string;
  first_harvest_date: string;
  last_harvest_date: string;
  status: PlantingStatus | '';
  quantity: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Note {
  note_id: string;
  packet_id: string;
  planting_id: string;
  date: string;
  author: string;
  text: string;
  created_at: string;
}

export interface JournalEntry {
  entry_id: string;
  date: string;      // ISO yyyy-mm-dd
  author: string;
  category: string;  // watering, weeding, …
  text: string;
  created_at: string;
}

export interface Settings {
  last_frost: string;  // MM-DD
  first_frost: string; // MM-DD
  [k: string]: string;
}

export interface Snapshot {
  packets: Packet[];
  schedule: ScheduleRow[];
  plantings: Planting[];
  notes: Note[];
  journal: JournalEntry[];
  settings: Settings;
  fetched_at: string;
}

export type Mutation =
  | { action: 'upsert_planting'; record: Planting }
  | { action: 'delete_planting'; id: string }
  | { action: 'upsert_note'; record: Note }
  | { action: 'delete_note'; id: string }
  | { action: 'set_setting'; key: string; value: string }
  | { action: 'upsert_packet'; record: Packet }
  | { action: 'upsert_schedule'; record: ScheduleRow }
  | { action: 'upload_image'; packet_id: string; mime: string; data: string }
  | { action: 'upsert_journal'; record: JournalEntry }
  | { action: 'delete_journal'; id: string }
  | { action: 'upload_avatar'; who: string; mime: string; data: string };
