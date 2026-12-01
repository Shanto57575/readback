import type { Menu, MenuItem } from "../../src/types.js";

// A tiny hand-made menu for unit tests. The full Dhaka Burger House menu arrives with the
// scenario suite.

export const chickenBurger: MenuItem = {
  id: "item-chicken-burger",
  name: "Chicken Burger",
  category: "Burgers",
  basePrice: 32000,
  available: true,
  aliases: ["chicken burger", "চিকেন বার্গার", "murgir burger"],
  modifierGroups: [
    {
      id: "group-burger-extras",
      name: "Extras",
      required: false,
      minSelect: 0,
      maxSelect: 3,
      modifiers: [
        { id: "mod-extra-cheese", name: "Extra Cheese", priceDelta: 4000, available: true, aliases: [] },
        { id: "mod-no-onion", name: "No Onion", priceDelta: 0, available: true, aliases: [] },
      ],
    },
  ],
};

export const beefBurger: MenuItem = {
  id: "item-beef-burger",
  name: "Beef Burger",
  category: "Burgers",
  basePrice: 38000,
  available: true,
  aliases: ["beef burger", "বিফ বার্গার"],
  modifierGroups: [],
};

export const coke: MenuItem = {
  id: "item-coke",
  name: "Coke",
  category: "Drinks",
  basePrice: 6000,
  available: true,
  aliases: ["coke", "coca cola", "কোক"],
  modifierGroups: [
    {
      id: "group-coke-size",
      name: "Size",
      required: true,
      minSelect: 1,
      maxSelect: 1,
      modifiers: [
        { id: "mod-coke-small", name: "Small", priceDelta: 0, available: true, aliases: [] },
        { id: "mod-coke-large", name: "Large", priceDelta: 2000, available: true, aliases: ["boro", "বড়"] },
      ],
    },
  ],
};

export const smallMenu: Menu = { items: [chickenBurger, beefBurger, coke] };

// A one-item menu with a 10-letter alias, for exact threshold boundary tests.
export const boundaryItem: MenuItem = {
  id: "item-boundary",
  name: "Zzzzzzzzzz",
  category: "Test",
  basePrice: 100,
  available: true,
  aliases: ["abcdefghij"],
  modifierGroups: [],
};

export const boundaryMenu: Menu = { items: [boundaryItem] };
