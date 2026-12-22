import { CharClass } from '#constants';

export default {
    BenedictBox: [{
        meta_id: 0,
        name: 'Benedict Box',
        price: 0,
        item_type_id: 3,
        item_type_name: 'Primary',
        category_name: 'Benedict Box Primary Weapons',
        exclusive_for_class: CharClass.BenedictBox,
        item_data: {
            meshName: 'gun_rpegg',
            class: 'BenedictBox',
            tags: ['DefaultUnlocks']
        },
        is_available: true,
        unlock: 'default'
    }]
};
