import {
	deleteApp,
	fetchAppGroups,
	getAllApps,
	getAllTags,
	saveNewApp,
	updateTagWhiteList,
} from "api/fetchApi";
import { selectPageContent } from "store/selectors";
import {
	getState,
	setAllowedTags,
	setAppCollection,
	setIsLoading,
	setPage,
	setPageContent,
	setPageCount,
	setTotalCount,
	store,
} from "store/store";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDataManager } from "./DataManager";

vi.mock("api/fetchApi", () => ({
	deleteApp: vi.fn().mockResolvedValue(),
	getAllApps: vi.fn(),
	fetchUnfinishedApps: vi.fn(),
	getAllTags: vi.fn(),
	saveNewApp: vi.fn(),
	updateApp: vi.fn(),
	markAppDone: vi.fn(),
	updateTagWhiteList: vi.fn(),
	fetchAppGroups: vi.fn(),
}));

vi.mock("React", () => ({
	useEffect: vi.fn(),
}));

vi.mock("store/selectors", () => ({
	selectPageContent: vi.fn(),
}));

// Keep the real action creators, so that the assertions compare real actions
vi.mock("store/store", async (importOriginal) => ({
	...(await importOriginal()),
	getState: vi.fn(),
	store: {
		dispatch: vi.fn(),
	},
}));

vi.mock("api/helpers", () => ({
	mapEntityToDb: vi.fn(),
	getAllApps: vi.fn(),
	getAllTags: vi.fn(),
	fetchAppGroups: vi.fn(),
}));

describe("useDataManager", () => {
	const { dispatch } = store;
	const PAGE_SIZE = 20;
	const appCollection = [
		{ id: 1, key: "app1", name: "App 1" },
		{ id: 2, key: "app2", name: "App 2" },
	];
	const appTags = [{ id: 1, name: "tag1" }];

	beforeEach(() => {
		vi.clearAllMocks();
		getState.mockReturnValue({
			appCollection,
			page: 1,
			pageCount: 1,
			pageSize: PAGE_SIZE,
		});
	});

	it("seedStore should fetch apps and tags, then set state", async () => {
		const { seedStore } = useDataManager();
		getAllApps.mockResolvedValue(appCollection);
		getAllTags.mockResolvedValue(appTags);
		fetchAppGroups.mockResolvedValue([]);

		await seedStore();

		expect(dispatch).toHaveBeenCalledWith(setAppCollection(appCollection));
		expect(dispatch).toHaveBeenCalledWith(setTotalCount(appCollection.length));
		expect(dispatch).toHaveBeenCalledWith(
			setPageCount(Math.ceil(appCollection.length / PAGE_SIZE)),
		);
		expect(dispatch).toHaveBeenCalledWith(setPage(1));
		expect(dispatch).toHaveBeenCalledWith(setAllowedTags(appTags));
	});

	it("openFirstPage should set page content", () => {
		const { openFirstPage } = useDataManager();
		const apps = [{ key: "app1" }];
		selectPageContent.mockReturnValue(apps);
		const getPageContent = vi.fn().mockReturnValue([]);

		openFirstPage();

		expect(dispatch).toHaveBeenCalledWith(setPageContent(apps));
	});

	it("refreshAppCollection should fetch and set app collection", async () => {
		const { refreshAppCollection } = useDataManager();
		const apps = [{ id: 1, name: "App1" }];
		getAllApps.mockResolvedValue(apps);

		await refreshAppCollection();

		expect(dispatch).toHaveBeenCalledWith(setAppCollection(apps));
	});

	it("deleteItem should delete app and update state", async () => {
		const { deleteItem } = useDataManager();
		const appId = 1;
		const apps = [{ id: 1, name: "App1" }];
		getState.mockReturnValue({
			appCollection: apps,
			pageContent: apps,
			totalCount: 5,
		});
		deleteApp.mockResolvedValue(apps[0]);

		await deleteItem(appId);

		expect(deleteApp).toHaveBeenCalledWith(appId);
		expect(dispatch).toHaveBeenCalledWith(setAppCollection([]));
		expect(dispatch).toHaveBeenCalledWith(setPageContent([]));
		expect(dispatch).toHaveBeenCalledWith(setTotalCount(4));
	});

	it.each([
		["the last page has room", 1, 1, 1, true],
		["another page is shown", 25, 1, 2, false],
		["the last page is full", 20, 1, 2, false],
	])("saveNewItem when %s", async (_, count, page, pageCount, isShown) => {
		const { saveNewItem } = useDataManager();
		const apps = Array.from({ length: count }, (_, i) => ({ id: i }));
		const newApp = { id: "new" };
		getState.mockReturnValue({
			appCollection: apps,
			page,
			pageSize: PAGE_SIZE,
			totalCount: 30,
		});
		saveNewApp.mockResolvedValue(newApp);

		saveNewItem({ name: "New" });
		await vi.waitFor(() =>
			expect(dispatch).toHaveBeenLastCalledWith(setIsLoading(false)),
		);

		expect(dispatch).toHaveBeenCalledWith(setAppCollection([...apps, newApp]));
		expect(dispatch).toHaveBeenCalledWith(setTotalCount(31));
		expect(dispatch).toHaveBeenCalledWith(setPageCount(pageCount));
		const pageUpdate = setPageContent([...apps, newApp]);
		if (isShown) {
			expect(dispatch).toHaveBeenCalledWith(pageUpdate);
		} else {
			expect(dispatch).not.toHaveBeenCalledWith(
				expect.objectContaining({ type: pageUpdate.type }),
			);
		}
	});

	it("updateAllowedTags should update tags and set allowed tags", async () => {
		const { updateAllowedTags } = useDataManager();
		const tags = [{ id: 1, name: "Tag1" }];
		updateTagWhiteList.mockResolvedValue(tags);

		const result = await updateAllowedTags(tags);

		expect(result).toEqual(tags);
		expect(updateTagWhiteList).toHaveBeenCalledWith(tags);
		expect(dispatch).toHaveBeenCalledWith(setAllowedTags(tags));
		expect(dispatch).toHaveBeenLastCalledWith(setIsLoading(false));
	});

	it("updateAllowedTags should stop loading when the update fails", async () => {
		const { updateAllowedTags } = useDataManager();
		updateTagWhiteList.mockRejectedValue(new Error("Update failed"));

		const result = await updateAllowedTags(["Tag1"]);

		expect(result).toBeUndefined();
		expect(dispatch).toHaveBeenLastCalledWith(setIsLoading(false));
	});
});
