export const ROOM_PHOTO_GUIDES = {
    Bathroom: [
      '1. Wide shot of the entire bathroom (vanity, mirror, and floor)',
      '2. Close-up of the shower drain, tub floor, and bath mat (check for hair)',
      '3. Close-up of the toilet base, rim, and sink basin',
    ],
    Kitchen: [
      '1. Wide shot of countertops, sink, and appliances',
      '2. Angled floor shot toward overhead light (shows swept & mopped tile)',
      '3. Close-up inside empty sink and open fridge/microwave',
    ],
    Bedroom: [
      '1. Wide shot of the made bed and pillows from the doorway',
      '2. Close-up of bedside tables and floor around the bed',
    ],
    Livingroom: [
      '1. Wide shot of sofa, throw pillows, and coffee table',
      '2. Angled floor shot under coffee table and along baseboards',
    ],
  };
  
  // Helper to match keys like "Bathroom_1" or "Kitchen_2"
  export const getPhotoGuideForRoom = (roomKey = '') => {
    const baseRoom = Object.keys(ROOM_PHOTO_GUIDES).find((prefix) =>
      roomKey.toLowerCase().startsWith(prefix.toLowerCase())
    );
    return (
      ROOM_PHOTO_GUIDES[baseRoom] || [
        '1. Wide shot of the entire room',
        '2. Close-up shot of the floor and main surfaces',
      ]
    );
  };
  