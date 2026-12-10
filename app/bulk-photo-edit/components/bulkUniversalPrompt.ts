import { CLOTHING_STYLES } from "@/app/ai-editor/_components/clothingStyles";
import type { BulkExtras } from "./types";

/**
 * The ONE prompt every photo in Bulk Photo Edit is sent with.
 * Nothing here is chosen by the visitor except the optional outfit (style + colour).
 * Output is a professional, straight, front-facing studio ID / passport style photo.
 */

const HEAD_COVER_STYLES = ["Hijab", "Burqa", "Niqab", "Khimar"];

const IDENTITY_RULE =
    "IDENTITY (most important): the attached photo is the source of truth. Edit this exact person. Keep the face, facial structure, eyes, nose, lips, ears, hair, apparent age, ethnicity and every recognisable feature exactly the same. Never generate a different person, never merge people, never add extra people.";

const POSE_RULE =
    "STUDIO POSE (apply to every photo, it beats any instruction to keep the original pose or angle): the person must look as if they sat on a studio stool and were photographed straight-on by a passport photographer. If the original is tilted, turned or leaning, re-pose the head, neck and shoulders so that: the vertical line through forehead, nose, lips and chin is perfectly vertical; the line through the outer corners of both eyes is perfectly horizontal; both ears are at the same height; the neck is straight and centered; both shoulders are level, square to the camera and symmetrical; the chin is level; both eyes look straight into the lens. Redraw the head and shoulders for this, do not just rotate the picture. Expression: natural and neutral, mouth closed (a very slight natural smile at most), eyes open.";

const SKIN_RULE =
    "PROFESSIONAL SKIN RETOUCH (always apply, like a skilled retoucher preparing a clean studio ID photo): make the skin of the face, neck, ears and any visible skin clean, fresh, healthy, evenly lit and clearly brighter by a medium, believable amount. Remove dark patches, tan marks, uneven pigmentation, blotches, stains, dust specks, pimples, acne marks, dark under-eye circles and oily shine so forehead, cheeks, nose, chin, eye area, neck and ears share one smooth, consistent tone, with the face, neck and ears matching in colour. Keep realistic fine skin texture and pores, no plastic, waxy or over-smoothed beauty-filter look. Keep the person's natural undertone and ethnicity: never pale, chalky, gray, orange or pink. Never add moles, freckles, spots, marks or scars that are not in the original photo.";

const backgroundRule = (extras: BulkExtras): string => {
    const hex = /^#[0-9A-F]{6}$/i.test(extras.bgHex) ? extras.bgHex.toUpperCase() : "#FFFFFF";
    const colour = hex === "#FFFFFF" ? "pure white (#FFFFFF)" : `the exact solid colour ${hex}`;
    const spill = hex === "#FFFFFF" ? "" : ` The backdrop colour must be exactly ${hex}, not lighter, darker or tinted, and it must not cast any colour onto the face, skin or clothing.`;
    return `BACKGROUND: one single seamless, plain, uniform ${colour} studio backdrop from edge to edge. No scenery, gradient, pattern, object, seam, or shadow on the backdrop.${spill} Clean natural edges around the hair and shoulders with no halos or jagged cut-out edges.`;
};

const LIGHTING_RULE =
    "LIGHTING AND CAMERA: soft, even, frontal studio lighting, no harsh shadows on the face, no colour cast, camera at eye level with a portrait lens look (about 85mm), no wide-angle distortion. Keep the person centered with the head and shoulders fully visible and a little clear space above the head, so the photo crops neatly to passport, visa or ID sizes.";

const QUALITY_RULE =
    "FINAL QUALITY (apply to every photo): output at the highest resolution and sharpness you can, like a 50-megapixel studio camera shot, so hair strands, eyebrows, eyelashes, eyes, beard, fabric, collar edges and stitching stay crisp when zoomed in. No blur, noise, grain, compression artifacts or pixelation. A believable real photograph, never plastic, painted or over-smoothed. No text, logos, frames, borders or watermarks.";

const keepClothesRule = (): string =>
    "CLOTHING (keep): the person keeps their own clothing. Redraw it neatly on the straightened body as an identical copy: the same garment type, the same exact colours and shades, the same print or pattern, the same fabric look, the same neckline and collar, and the same head covering (hijab, scarf, cap) in the same style and colour, now hanging symmetrically on both sides. Do not change the design or colour of the clothing, and do not copy the old slanted shoulder line or crooked folds.";

const changeClothesRule = (extras: BulkExtras): string => {
    const style = CLOTHING_STYLES.find((item) => item.name === extras.outfitStyle);
    const colour = extras.outfitColor ? (/^#[0-9A-F]{6}$/i.test(extras.outfitColor) ? `the exact colour ${extras.outfitColor.toUpperCase()}` : extras.outfitColor.toLowerCase()) : "";
    const garment = style ? style.prompt + (style.accessories ? `. ALSO ADD these accessories, drawn clearly, in realistic detail and perfectly symmetrical, never covering or changing the face: ${style.accessories}` : "") : "";
    if (!garment && !colour)
        return keepClothesRule();
    const keepsHeadCover = Boolean(style) && (HEAD_COVER_STYLES.includes(style!.name) || Boolean(style!.accessories));
    const headCoverRule = keepsHeadCover
        ? "HEAD COVERING: the new garment includes its own head covering, drawn symmetrically on both sides of the face."
        : "HEAD COVERING: the old clothes are being replaced, so any cloth on or around the head or over the shoulders in the input (dupatta, scarf, shawl, hijab, veil, wrap) must be completely removed and not redrawn. The head is uncovered with the real hair visible naturally, and only the newly chosen clothing appears on the body.";
    const what = garment
        ? `Change only the visible clothing to ${garment}${colour ? ` in ${colour}` : ""}`
        : `Change only the colour of the visible clothing to ${colour}, keeping the same garment shape`;
    return `CLOTHING (change): ${what}, professionally styled, fitted naturally and symmetrically to the straightened body, with realistic clean edges. ${headCoverRule} Changing the clothing must NOT change or tint the skin: the clothing colour casts no colour onto the face, neck or hands, which keep exactly the same skin colour and shade.`;
};

export const buildUniversalBulkPrompt = (extras: BulkExtras): string => [
    "You are a professional passport and ID photographer with a DSLR studio and an expert retoucher. Turn the attached photo into ONE perfect, professional, straight-on studio portrait of the same person.",
    "",
    IDENTITY_RULE,
    "",
    POSE_RULE,
    "",
    SKIN_RULE,
    "",
    extras.outfitStyle || extras.outfitColor ? changeClothesRule(extras) : keepClothesRule(),
    "",
    backgroundRule(extras),
    "",
    LIGHTING_RULE,
    "",
    QUALITY_RULE,
    "",
    "Return one finished edited photo of this single person only.",
].join("\n");
