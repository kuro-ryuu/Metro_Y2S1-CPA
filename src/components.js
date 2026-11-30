const escapeHtml = value =>
  String(value ?? 'Not provided').replace(
    /[&<>"']/g,
    character =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character]
  );

const restaurantRow = restaurant => {
  const {name, company} = restaurant;
  const row = document.createElement('tr');

  row.innerHTML = `<td class="restaurant-name">${escapeHtml(name)}</td><td>${escapeHtml(company)}</td>`;
  return row;
};

const restaurantModal = (restaurant, menu, menuPeriod = 'daily') => {
  const {name, address, postalCode, city, phone, company} = restaurant;
  const {courses = [], days = [], loading = false, error = false} = menu ?? {};
  let menuHtml = '';

  const renderCourses = menuCourses =>
    menuCourses
      .map(({name: courseName, price, diets}) => {
        const courseDetails = [price, diets]
          .filter(Boolean)
          .map(escapeHtml)
          .join(' | ');

        return `<li><strong>${escapeHtml(courseName)}</strong>${courseDetails ? `: ${courseDetails}` : ''}</li>`;
      })
      .join('');

  if (menuPeriod === 'weekly' && Array.isArray(days)) {
    menuHtml = days
      .map(({date, courses: dayCourses = []}) => {
        const dayMenu = renderCourses(dayCourses);
        return dayMenu
          ? `<section><h4>${escapeHtml(date)}</h4><ul>${dayMenu}</ul></section>`
          : '';
      })
      .join('');
  } else if (Array.isArray(courses)) {
    const dailyCourses = renderCourses(courses);
    if (dailyCourses) {
      menuHtml = `<ul>${dailyCourses}</ul>`;
    }
  }

  if (!menuHtml) {
    const menuMessage = loading
      ? 'Loading menu...'
      : menuPeriod === 'weekly'
        ? error
          ? 'Unable to load the weekly menu.'
          : 'No weekly menu available.'
        : error
          ? "Unable to load today's menu."
          : 'No menu available today.';
    menuHtml = `<p>${menuMessage}</p>`;
  }

  return `<h2>${escapeHtml(name)}</h2>
    <dl>
      <dt>Address</dt><dd>${escapeHtml(address)}</dd>
      <dt>Postal code</dt><dd>${escapeHtml(postalCode)}</dd>
      <dt>City</dt><dd>${escapeHtml(city)}</dd>
      <dt>Phone number</dt><dd>${escapeHtml(phone)}</dd>
      <dt>Company</dt><dd>${escapeHtml(company)}</dd>
    </dl>
    <section aria-labelledby="restaurant-menu-heading">
      <label for="menu-period">Menu period</label>
      <select id="menu-period" name="menu-period">
        <option value="daily"${menuPeriod === 'daily' ? ' selected' : ''}>Daily</option>
        <option value="weekly"${menuPeriod === 'weekly' ? ' selected' : ''}>Weekly</option>
      </select>
      <h3 id="restaurant-menu-heading">${menuPeriod === 'weekly' ? 'Weekly' : 'Daily'} menu</h3>
      <div id="restaurant-menu" aria-live="polite">${menuHtml}</div>
    </section>
    <form method="dialog">
      <button type="submit">Close</button>
    </form>`;
};

export {restaurantRow, restaurantModal};
