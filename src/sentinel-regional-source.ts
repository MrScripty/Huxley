// Public AWS object HEAD identities confirmed 2026-12-26.
// ETags identify the source objects, not SHA-256 digests; per-image SHA-256
// is separately stored in sentinel-regional-images.ts.
export const sentinelRegionalSourceReceipt={
 acquiredAtUTC:'2026-12-26',
 sourceProduct:'ESA WorldCover annual median Sentinel-2 L2A RGBNIR, 2021 v200',
 sourceGrid:'EPSG:4326 native 1/12000 degree pixels; stored 1500x1500 overview, 1/1500 degree',
 sourceObjects:[
 ['N08E117','d9da13caec4bc02fb1466a90372ca9e6-31','2022-12-10T14:11:13Z',255858347],
 ['N08E118','41ff13a40d78305a8e50e7d6ba96f4ea-3','2022-12-10T14:07:27Z',19529098],
 ['N09E117','243e0816fa97474216effc59114ffc08-8','2022-12-10T14:13:52Z',64098119],
 ['N09E118','66349762d212a205c58a25db20167ea0-35','2022-12-10T14:20:47Z',293176692],
 ['N09E119','3bde19dbf016992da365b9dadf6c1fcc','2022-12-10T14:11:40Z',5434757],
 ['N10E118','5f3ae86f17f023a0470f07fc1f7f1247-9','2022-12-10T14:18:05Z',73418050],
 ['N10E119','76e3c2749b7f253b1f2101af4d9014d5-41','2022-12-10T14:33:19Z',339983515],
 ['N11E119','d04b23fe60a17ac84df75f08e32d3dbb-21','2022-12-10T14:26:11Z',174825629],
 ],
 boundaryMethod:'Rasterize centre cells of largest polygons from 12 mainland NAMRIA/PSA/OCHA municipal geometries already in repository. Cropped overview windows pad their bounding intersection by 0.012° inside each COG. This is only a coverage surrogate, not authoritative shoreline.',
 validCellRule:'All RGB overview band values >0; zero source NoData made transparent; no infilling.',
 colorStretch:'round(255 * clamp(DN/3000,0,1)^(1/2.2)); lossy WebP quality 78'
} as const;
