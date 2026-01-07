// Populate dropdowns on load
document.addEventListener('DOMContentLoaded', () => {
    const hours = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
    const minutes = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

    const populate = (id, options, defaultValue) => {
        const select = document.getElementById(id);
        if (!select) return;
        options.forEach(opt => {
            const el = document.createElement('option');
            el.value = opt;
            el.textContent = opt;
            if (opt === defaultValue) el.selected = true;
            select.appendChild(el);
        });
    };

    populate('ci-hour', hours, '09');
    populate('ci-minute', minutes, '00');
    populate('co-hour', hours, '06');
    populate('co-minute', minutes, '00');
});

document.getElementById('fillBtn').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab.url || (!tab.url.includes('zoho.com') && !tab.url.includes('zoho.in') && !tab.url.includes('zoho.eu'))) {
        alert('Please open Zoho People Attendance page.');
        return;
    }

    const getVal = (id) => document.getElementById(id).value;

    const checkInFormatted = `${getVal('ci-hour')}:${getVal('ci-minute')} ${getVal('ci-period')}`;
    const checkOutFormatted = `${getVal('co-hour')}:${getVal('co-minute')} ${getVal('co-period')}`;

    // Enable stop button when filling starts
    document.getElementById('stopBtn').disabled = false;

    try {
        await chrome.tabs.sendMessage(tab.id, {
            type: "START_ZOHO_FILL",
            checkIn: checkInFormatted,
            checkOut: checkOutFormatted
        });
    } catch (err) {
        console.log("Content script not found, injecting...");
        try {
            await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['content.js']
            });
            setTimeout(() => {
                chrome.tabs.sendMessage(tab.id, {
                    type: "START_ZOHO_FILL",
                    checkIn: checkInFormatted,
                    checkOut: checkOutFormatted
                });
            }, 100);
        } catch (injectErr) {
            alert("Please refresh the Zoho page and try again.");
        }
    }
});

document.getElementById('stopBtn').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
        chrome.tabs.sendMessage(tab.id, { type: "STOP_ZOHO_FILL" });
    }
    document.getElementById('stopBtn').disabled = true;
});

document.getElementById('closeBtn').addEventListener('click', () => {
    window.close();
});
