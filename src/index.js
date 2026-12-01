import {restaurantModal, restaurantRow} from './components.js';
import {baseUrl} from './variables.js';
import {fetchData} from './utils.js';

const restaurantTableBody = document.querySelector('tbody');
const restaurantDialog = document.querySelector('dialog');
const favoritesFilterButton = document.querySelector('#favorites-filter');
const exportFavoritesButton = document.querySelector('#export-favorites');
const appStatus = document.querySelector('#app-status');
const favoritesStorageKey = 'metroY2S1.restaurantFavorites';
let currentMenuRequest = 0;
let restaurants = [];
let showingFavorites = false;
let favoriteIds = new Set();

const announce = (message) => {
  appStatus.textContent = message;
  appStatus.hidden = !message;
};

try {
  const savedFavorites = JSON.parse(
    window.localStorage.getItem(favoritesStorageKey) || '[]'
  );
  if (
    !Array.isArray(savedFavorites) ||
    savedFavorites.some((id) => typeof id !== 'string')
  ) {
    throw new Error('Saved favorites are not a list of restaurant IDs');
  }

  favoriteIds = new Set(savedFavorites);
} catch (error) {
  console.error('Failed to load saved favorites:', error);
  announce('Saved favorites could not be loaded in this browser.');
}

const persistFavorites = () => {
  try {
    window.localStorage.setItem(
      favoritesStorageKey,
      JSON.stringify([...favoriteIds])
    );
    announce('');
  } catch (error) {
    console.error('Failed to save favorites:', error);
    announce('Favorites changed, but could not be saved in this browser.');
  }
};

const updateRestaurantModal = (restaurant, menu, menuPeriod) => {
  restaurantDialog.innerHTML = restaurantModal(restaurant, menu, menuPeriod);
  if (!restaurantDialog.open) {
    restaurantDialog.showModal();
  }

  restaurantDialog
    .querySelector('#menu-period')
    .addEventListener('change', (event) => {
      loadMenu(restaurant, event.target.value);
    });
};

const loadMenu = async (restaurant, menuPeriod = 'daily') => {
  const {_id} = restaurant;
  const requestId = ++currentMenuRequest;
  const language = document.documentElement.lang
    ? document.documentElement.lang
    : 'en';

  updateRestaurantModal(restaurant, {loading: true}, menuPeriod);
  try {
    const menu = await fetchData(
      `${baseUrl}/restaurants/${encodeURIComponent(menuPeriod)}/${encodeURIComponent(_id)}/${encodeURIComponent(language)}`
    );
    if (requestId === currentMenuRequest) {
      updateRestaurantModal(restaurant, menu, menuPeriod);
    }
  } catch (error) {
    if (requestId === currentMenuRequest) {
      console.error('Failed to load menu:', error);
      updateRestaurantModal(restaurant, {error: true}, menuPeriod);
    }
  }
};

const renderRestaurants = () => {
  const visibleRestaurants = showingFavorites
    ? restaurants.filter(({_id}) => favoriteIds.has(String(_id)))
    : restaurants;
  const rows = [...visibleRestaurants]
    .sort(({name: firstName}, {name: secondName}) =>
      firstName.localeCompare(secondName, 'fi')
    )
    .map((restaurant) => {
      const restaurantId = String(restaurant._id);
      const isFavorite = favoriteIds.has(restaurantId);
      const row = restaurantRow(restaurant, isFavorite);
      const nameCell = row.querySelector('.restaurant-name');
      const favoriteCheckbox = row.querySelector('.favorite-toggle');

      nameCell.addEventListener('click', () => {
        document.querySelectorAll('.restaurant-name').forEach((element) => {
          element.classList.remove('highlight');
        });
        nameCell.classList.add('highlight');
        loadMenu(restaurant);
      });
      favoriteCheckbox.addEventListener('change', () => {
        if (favoriteCheckbox.checked) {
          favoriteIds.add(restaurantId);
        } else {
          favoriteIds.delete(restaurantId);
        }
        persistFavorites();
        renderRestaurants();
      });
      return row;
    });

  restaurantTableBody.replaceChildren(...rows);
  if (rows.length === 0) {
    const emptyRow = document.createElement('tr');
    const emptyCell = document.createElement('td');

    emptyCell.colSpan = 4;
    emptyCell.textContent = showingFavorites
      ? 'No favorite restaurants yet.'
      : 'No restaurants available.';
    emptyRow.append(emptyCell);
    restaurantTableBody.append(emptyRow);
  }
};

const csvCell = (value) => {
  const text = String(value ?? '');
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

const exportFavorites = () => {
  const favorites = restaurants.filter(({_id}) =>
    favoriteIds.has(String(_id))
  );
  if (favorites.length === 0) {
    announce('Add restaurants to Favorites before exporting.');
    return;
  }

  const columns = [
    ['Name', 'name'],
    ['Company', 'company'],
    ['Address', 'address'],
    ['Postal code', 'postalCode'],
    ['City', 'city'],
    ['Phone', 'phone'],
  ];
  const csv = [
    columns.map(([label]) => csvCell(label)).join(','),
    ...favorites.map((restaurant) =>
      columns.map(([, field]) => csvCell(restaurant[field])).join(',')
    ),
  ].join('\r\n');
  const file = new Blob([`\uFEFF${csv}`], {
    type: 'text/csv;charset=utf-8',
  });
  const downloadUrl = URL.createObjectURL(file);
  const downloadLink = document.createElement('a');

  downloadLink.href = downloadUrl;
  downloadLink.download = 'favorite-restaurants.csv';
  document.body.append(downloadLink);
  downloadLink.click();
  downloadLink.remove();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
};

favoritesFilterButton.addEventListener('click', () => {
  showingFavorites = !showingFavorites;
  favoritesFilterButton.setAttribute('aria-pressed', String(showingFavorites));
  renderRestaurants();
});

exportFavoritesButton.addEventListener('click', exportFavorites);

const showRestaurantLoadError = () => {
  const row = document.createElement('tr');
  const errorCell = document.createElement('td');

  errorCell.colSpan = 4;
  errorCell.textContent = 'Error loading restaurants.';
  row.append(errorCell);
  restaurantTableBody.append(row);
};

const loadRestaurants = async () => {
  try {
    const loadedRestaurants = await fetchData(`${baseUrl}/restaurants`);
    if (!Array.isArray(loadedRestaurants)) {
      throw new Error('Restaurant API response was not a list');
    }

    restaurants = loadedRestaurants;
    renderRestaurants();
  } catch (error) {
    console.error('Failed to load restaurants:', error);
    showRestaurantLoadError();
  }
};

loadRestaurants();
