<template>
  <footer class="border-top bg-body py-3">
    <div class="container-fluid">
      <div class="d-flex flex-column flex-sm-row justify-content-between gap-2">
        <span class="text-body-secondary"> SH-ParcelLocator </span>

        <nav aria-label="Footer-Navigation">
          <ul class="list-unstyled d-flex flex-wrap gap-3 mb-0">
            <li>
              <RouterLink to="/help">Help</RouterLink>
            </li>
            <li>
              <RouterLink to="/data-sources">Data Sources and Licenses</RouterLink>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  </footer>
</template>
