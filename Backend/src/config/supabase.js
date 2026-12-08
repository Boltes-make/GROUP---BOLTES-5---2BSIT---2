const path = require('path');
const dotenv = require('dotenv');
const { createClient } = require('@supabase/supabase-js');

const projectRoot = path.resolve(__dirname, '../../../');
dotenv.config({ path: path.join(projectRoot, '.env.local') });
dotenv.config({ path: path.join(projectRoot, '.env') });

function getSupabaseConfig() {
    const configuredUrl = process.env.SUPABASE_URL?.trim();
    const anonKey = process.env.SUPABASE_ANON_KEY?.trim();

    if (!configuredUrl || !anonKey) {
        throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY must be configured.');
    }

    let projectUrl;
    try {
        projectUrl = new URL(configuredUrl);
    } catch {
        throw new Error('SUPABASE_URL must be a valid Supabase project URL.');
    }

    if (!['http:', 'https:'].includes(projectUrl.protocol) ||
        projectUrl.search || projectUrl.hash ||
        !['', '/', '/rest/v1', '/rest/v1/'].includes(projectUrl.pathname)) {
        throw new Error('SUPABASE_URL must be the project URL, not a REST endpoint or another API path.');
    }

    return { url: projectUrl.origin, anonKey };
}

function createSupabaseClient() {
    const { url, anonKey } = getSupabaseConfig();
    return createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false }
    });
}

module.exports = {
    createSupabaseClient,
    getSupabaseConfig
};
