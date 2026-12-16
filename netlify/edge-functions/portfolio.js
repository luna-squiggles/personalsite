// lunamustfa.com/portfolio shows the portfolio from its own site, so there's
// only one copy to look after. It's passed straight through, password page
// and all: the portfolio decides who gets in, not this file.
const HOME = 'https://portfolio.lunam.dev';

export default async (request) => {
    const url = new URL(request.url);
    // the slash matters: the portfolio's own links are relative
    if (url.pathname === '/portfolio') return Response.redirect(new URL('/portfolio/' + url.search, url), 308);

    const headers = new Headers();
    for (const name of ['accept', 'accept-language', 'content-type', 'cookie', 'if-none-match', 'if-modified-since', 'range']) {
        const value = request.headers.get(name);
        if (value) headers.set(name, value);
    }
    const post = request.method === 'POST';
    const reply = await fetch(HOME + url.pathname.slice('/portfolio'.length) + url.search, {
        method: post ? 'POST' : request.method === 'HEAD' ? 'HEAD' : 'GET',
        headers,
        body: post ? await request.arrayBuffer() : undefined,
        redirect: 'manual',
    });

    const out = new Headers(reply.headers);
    for (const name of ['content-encoding', 'content-length', 'transfer-encoding']) out.delete(name); // fetch has unpacked it
    out.set('x-robots-tag', 'noindex, nofollow');
    // keep redirects (after the password, say) under /portfolio
    const to = out.get('location');
    if (to) {
        const next = new URL(to, HOME);
        out.set('location', next.origin === HOME ? '/portfolio' + next.pathname + next.search : to);
    }
    return new Response(reply.body, { status: reply.status, headers: out });
};

export const config = { path: ['/portfolio', '/portfolio/*'] };
