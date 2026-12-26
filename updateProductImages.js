
require('dotenv').config();

const connectDatabase = require('./config/database');
const Product = require('./models/Product');

const productImages = [
    {
        name: 'Samsung Galaxy S23 5G',
        imageUrl: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600'
    },
    {
        name: 'iPhone 16',
        imageUrl: 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=600'
    },
    {
        name: 'Wireless Bluetooth Earbuds',
        imageUrl: 'https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?w=600'
    },
    {
        name: 'Smart Watch',
        imageUrl: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600'
    },
    {
        name: 'Power Bank',
        imageUrl: 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=600'
    },
    {
        name: 'Fast Mobile Charger',
        imageUrl: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=600'
    }
];

async function updateImages() {
    try {
        await connectDatabase();

        for (const item of productImages) {
            const result = await Product.updateOne(
                { name: item.name },
                { $set: { imageUrl: item.imageUrl } }
            );

            console.log(
                `${item.name}: ${
                    result.matchedCount > 0
                        ? 'Image updated'
                        : 'Product name not found'
                }`
            );
        }

        console.log('Product image update completed.');

    } catch (error) {
        console.error('Error:', error.message);
    } finally {
        process.exit();
    }
}

updateImages();
