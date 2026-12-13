import type { BaseScene } from '../captions/captionSchema';

/** SYNTHETIC base scene used only by mock fixtures. */
export const SCENE_FOR_FIXTURE: BaseScene = {
  video_style: 'Realistic tabletop footage in one uninterrupted continuous shot.',
  lighting: 'Even indoor daylight from the left with soft shadows on the table.',
  perspective_view: 'Static side-on view at table height with the whole box and the table surface in frame.',
  subjects_lifecycle: [{ subject_id: '<|Subject1|>', display_name: 'Rectangular box', subject_attribute: 'Rigid matte light-brown cardboard box, about twice as tall as it is wide.' }],
  init_frame_visual_description: 'A rigid light-brown cardboard box is tilted to the right on a wooden table and touches the table only along its lower right bottom edge. Nothing touches the box. A plain pale wall fills the background.',
  quality: { video_quality: 'Sharp image with rigid straight box edges and natural motion blur only on fast movement.', text_logos_overlays: null, artifacts: null },
};
