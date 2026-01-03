const { parseShippingData } = require('./shippingDataParser');
const VOLUMETRIC_DIVISOR = 5000;

const calculateDeliveryFee = (packageInformationString) => {
    const { length, width, height, weight } = parseShippingData(packageInformationString);
    const volumetricWeight = (length * width * height) / VOLUMETRIC_DIVISOR;
    const chargeableWeight = Math.max(weight, volumetricWeight);

    if (chargeableWeight <= 0.5) return 200;
    if (chargeableWeight <= 1) return 250;
    if (chargeableWeight <= 2) return 350;
    if (chargeableWeight <= 5) return 500;
    if (chargeableWeight > 5) {
        return 500 + (Math.ceil(chargeableWeight - 5) * 100);
    }
    return 200;
};
module.exports = { calculateDeliveryFee };