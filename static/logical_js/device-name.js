// An editable label, never a device identifier or a source of trust.
window.suggestDeviceName = function({userAgent = '', maxTouchPoints = 0} = navigator) {
    const ua = userAgent;
    const platform = /iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1) ? 'iPad'
        : /iPhone|iPod/.test(ua) ? 'iPhone'
        : /Android/.test(ua) ? 'Android'
        : /Macintosh/.test(ua) ? 'Mac'
        : /Windows/.test(ua) ? 'Windows'
        : /CrOS/.test(ua) ? 'ChromeOS'
        : /Linux/.test(ua) ? 'Linux' : '';
    const browser = /SamsungBrowser\//.test(ua) ? 'Samsung Internet'
        : /Edg(e|A|iOS)?\//.test(ua) ? 'Edge'
        : /Firefox\/|FxiOS\//.test(ua) ? 'Firefox'
        : /OPR\//.test(ua) ? 'Opera'
        : /Chrome\/|CriOS\//.test(ua) ? 'Chrome'
        : /Safari\//.test(ua) ? 'Safari' : '';
    return [platform, browser].filter(Boolean).join(' · ');
};
