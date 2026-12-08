/** @type {import('next').NextConfig} */
const nextConfig = {
    // Streamed partial prerenders can turn request-time 404s into soft 404s.
    // Render dynamic catalog routes on demand so crawlers receive real status codes.
    reactCompiler: true,
    images: {
        unoptimized: true,
    },
    turbopack: {
        rules: {
            "*.css": {
                loaders: ["@tailwindcss/turbopack"],
                as: "*.css",
            },
        },
    },
};

export default nextConfig;
