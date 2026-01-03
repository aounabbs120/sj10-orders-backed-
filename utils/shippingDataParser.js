const parseShippingData = (packageInfo) => {
    const defaults = { length: 10, width: 10, height: 10, weight: 0.5 };
    if (!packageInfo || typeof packageInfo !== 'string') return defaults;

    try {
        const parts = packageInfo.split(',');
        const dims = (parts[0] || '10x10x10').toLowerCase().replace(/cm/g, '').trim().split('x');
        const weightPart = parts[1] || '0.5kg';
        
        return { 
            length: parseFloat(dims[0]) || 10,
            width: parseFloat(dims[1]) || 10,
            height: parseFloat(dims[2]) || 10,
            weight: parseFloat(weightPart.toLowerCase().replace(/kg/g, '').trim()) || 0.5
        };
    } catch (error) { return defaults; }
};
module.exports = { parseShippingData };