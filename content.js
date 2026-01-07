// Flag to control the filling loop
let isFilling = false;

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "START_ZOHO_FILL") {
        if (!isFilling) {
            startFilling(request.checkIn, request.checkOut);
        }
    } else if (request.type === "STOP_ZOHO_FILL") {
        isFilling = false;
        console.log("🛑 Filling stopped by user.");
    }
});

function clickElement(element) {
    if (!element) return;
    element.click();
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
}

function selectDropdownOption(dropdownId, value) {
    const container = document.querySelector(`#${dropdownId}-container`);
    if (!container) return Promise.resolve(false);

    clickElement(container);

    return new Promise((resolve) => {
        setTimeout(() => {
            const listbox = document.querySelector(`#${dropdownId}-listbox`);
            if (!listbox) {
                resolve(false);
                return;
            }

            const options = listbox.querySelectorAll('li[role="option"]');
            for (const option of options) {
                const optionValue = option.getAttribute("aria-label") || option.textContent.trim();
                if (optionValue === String(value) || optionValue === value) {
                    clickElement(option);
                    resolve(true);
                    return;
                }
            }
            resolve(false);
        }, 150);
    });
}

async function setDateTimeValue(inputId, dateValue, timeValue) {
    const timeMatch = timeValue.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!timeMatch) return false;

    const hour = timeMatch[1];
    const minute = timeMatch[2];
    const period = timeMatch[3].toUpperCase();

    const container = document.querySelector(`#${inputId}-container`);
    if (!container) return false;

    clickElement(container);
    await new Promise((resolve) => setTimeout(resolve, 300));

    const picker = document.querySelector(`#${inputId}-container-picker`);
    if (picker) {
        const [day] = dateValue.split("-");
        const dateCells = picker.querySelectorAll('td[role="gridcell"]');

        for (const cell of dateCells) {
            const text = cell.textContent.trim();
            if (text === String(parseInt(day)) && !cell.classList.contains("is-disabled")) {
                clickElement(cell);
                await new Promise((resolve) => setTimeout(resolve, 200));
                break;
            }
        }
    }

    const pickerId = `${inputId}-container-picker-timeinput`;

    await selectDropdownOption(`${pickerId}-hour`, hour);
    await new Promise((resolve) => setTimeout(resolve, 150));

    await selectDropdownOption(`${pickerId}-minute`, minute);
    await new Promise((resolve) => setTimeout(resolve, 150));

    await selectDropdownOption(`${pickerId}-period`, period);
    await new Promise((resolve) => setTimeout(resolve, 150));

    document.body.click();
    return true;
}

function selectReason(rowIndex) {
    const reasonContainer = document.querySelector(`#reg_req_reason_${rowIndex}-container`);
    if (!reasonContainer) return false;

    clickElement(reasonContainer);

    return new Promise((resolve) => {
        setTimeout(() => {
            const listbox = document.querySelector(`#reg_req_reason_${rowIndex}-listbox`);
            if (!listbox) {
                resolve(false);
                return;
            }

            const options = listbox.querySelectorAll('li[role="option"]');
            for (const option of options) {
                const text = option.getAttribute("aria-label") || option.textContent;
                if (text.includes("Regularization")) {
                    clickElement(option);
                    resolve(true);
                    return;
                }
            }
            resolve(false);
        }, 200);
    });
}

async function startFilling(checkInTime, checkOutTime) {
    isFilling = true;
    console.log("🚀 Starting Zoho Attendance Filling...");

    const tableBody = document.querySelector("#attRegTableBody");
    if (!tableBody) {
        alert("Could not find attendance table. Make sure the regularization form is open.");
        isFilling = false;
        return;
    }

    const rows = tableBody.querySelectorAll('tr[id$="-2025"]');
    if (rows.length === 0) {
        alert("No attendance rows found to fill.");
        isFilling = false;
        return;
    }

    let filledCount = 0;

    for (let idx = 0; idx < rows.length; idx++) {
        // Check if user stopped the process
        if (!isFilling) {
            alert(`Process stopped manually. Filled ${filledCount} rows.`);
            return;
        }

        const row = rows[idx];
        const rowId = row.id;
        const dateMatch = rowId.match(/(\d{2})-(\d{2})-(\d{4})/);

        if (!dateMatch) continue;

        const [, day, month, year] = dateMatch;
        const date = `${day}-${month}-${year}`;

        const dateObj = new Date(`${year}-${month}-${day}`);
        const dayOfWeek = dateObj.getDay();
        if (dayOfWeek === 0 || dayOfWeek === 6) continue;

        const checkInInput = row.querySelector('input[id^="check-in-"]');
        if (!checkInInput) continue;

        const indexMatch = checkInInput.id.match(/check-in-(\d+)/);
        if (!indexMatch) continue;

        const rowIndex = indexMatch[1];

        // Fill Check-in
        const ciSuccess = await setDateTimeValue(`check-in-${rowIndex}`, date, checkInTime);
        if (ciSuccess && isFilling) {
            await new Promise((r) => setTimeout(r, 400));
            // Fill Check-out
            const coSuccess = await setDateTimeValue(`check-out-${rowIndex}`, date, checkOutTime);
            if (coSuccess && isFilling) {
                await new Promise((r) => setTimeout(r, 400));
                // Select Reason
                await selectReason(rowIndex);
                filledCount++;
            }
        }

        await new Promise((r) => setTimeout(r, 800));
    }

    isFilling = false;
    alert(`✅ Successfully filled ${filledCount} rows!`);
}
