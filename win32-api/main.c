#define UNICODE
#define _UNICODE
#include <windows.h>
#include <windowsx.h>
#include <wchar.h>
#include "resource.h"

#define MAX_SHAPES      128
#define STATUS_HEIGHT   26
#define GRID_STEP       24

static const wchar_t CLASS_NAME[] = L"Win32DemoWindowClass";

typedef enum {
    SHAPE_RECT = 0,
    SHAPE_ELLIPSE = 1,
    SHAPE_DIAMOND = 2
} ShapeKind;

typedef struct {
    ShapeKind kind;
    RECT rect;
    COLORREF fillColor;
    COLORREF strokeColor;
} ShapeItem;

typedef struct {
    const wchar_t* name;
    COLORREF fill;
    COLORREF stroke;
} ColorPreset;

static const ColorPreset g_colors[] = {
    { L"Steel Blue",   RGB(70, 130, 180), RGB(20, 40, 80)  },
    { L"Coral Red",    RGB(220, 90, 80),  RGB(120, 30, 25) },
    { L"Forest Green", RGB(60, 160, 100), RGB(20, 80, 45)  },
    { L"Amber Gold",   RGB(235, 175, 50), RGB(130, 85, 10) }
};

static ShapeItem g_shapes[MAX_SHAPES];
static int       g_shapeCount   = 0;
static ShapeKind g_currentShape = SHAPE_RECT;
static int       g_currentColor = 0;
static BOOL      g_showGrid     = TRUE;

static BOOL      g_isDrawing    = FALSE;
static POINT     g_dragStart    = {0, 0};
static POINT     g_dragEnd      = {0, 0};
static POINT     g_cursorPos    = {0, 0};

/* ---------- Вспомогательные функции ---------- */
static RECT NormalizeRect(POINT a, POINT b)
{
    RECT r;
    r.left   = (a.x < b.x) ? a.x : b.x;
    r.right  = (a.x > b.x) ? a.x : b.x;
    r.top    = (a.y < b.y) ? a.y : b.y;
    r.bottom = (a.y > b.y) ? a.y : b.y;
    return r;
}

static const wchar_t* ShapeName(ShapeKind kind)
{
    switch (kind)
    {
    case SHAPE_ELLIPSE: return L"Ellipse";
    case SHAPE_DIAMOND: return L"Diamond";
    default:            return L"Rectangle";
    }
}

static void SyncMenuState(HWND hwnd)
{
    HMENU hMenu = GetMenu(hwnd);
    if (!hMenu) return;

    CheckMenuRadioItem(hMenu, IDM_SHAPE_RECT, IDM_SHAPE_DIAMOND,
                       IDM_SHAPE_RECT + (UINT)g_currentShape, MF_BYCOMMAND);
    CheckMenuRadioItem(hMenu, IDM_COLOR_BLUE, IDM_COLOR_GOLD,
                       IDM_COLOR_BLUE + (UINT)g_currentColor, MF_BYCOMMAND);
    CheckMenuItem(hMenu, IDM_VIEW_GRID,
                  MF_BYCOMMAND | (g_showGrid ? MF_CHECKED : MF_UNCHECKED));
}

/* ---------- Диалог About ---------- */
static INT_PTR CALLBACK AboutDlgProc(HWND hDlg, UINT msg, WPARAM wParam, LPARAM lParam)
{
    (void)lParam;
    switch (msg)
    {
    case WM_INITDIALOG:
        return TRUE;

    case WM_COMMAND:
        if (LOWORD(wParam) == IDOK || LOWORD(wParam) == IDCANCEL)
        {
            EndDialog(hDlg, LOWORD(wParam));
            return TRUE;
        }
        break;
    }
    return FALSE;
}

/* ---------- Рисование одной фигуры ---------- */
static void DrawSingleShape(HDC hdc, const ShapeItem* item, BOOL isPreview)
{
    HBRUSH brush = isPreview
        ? (HBRUSH)GetStockObject(NULL_BRUSH)
        : CreateSolidBrush(item->fillColor);
    HPEN pen = CreatePen(isPreview ? PS_DASH : PS_SOLID, isPreview ? 2 : 3, item->strokeColor);

    HGDIOBJ oldBrush = SelectObject(hdc, brush);
    HGDIOBJ oldPen   = SelectObject(hdc, pen);

    const RECT* r = &item->rect;
    switch (item->kind)
    {
    case SHAPE_RECT:
        Rectangle(hdc, r->left, r->top, r->right, r->bottom);
        break;

    case SHAPE_ELLIPSE:
        Ellipse(hdc, r->left, r->top, r->right, r->bottom);
        break;

    case SHAPE_DIAMOND:
        {
            POINT pts[4];
            int cx = (r->left + r->right) / 2;
            int cy = (r->top + r->bottom) / 2;
            pts[0].x = cx;       pts[0].y = r->top;
            pts[1].x = r->right; pts[1].y = cy;
            pts[2].x = cx;       pts[2].y = r->bottom;
            pts[3].x = r->left;  pts[3].y = cy;
            Polygon(hdc, pts, 4);
        }
        break;
    }

    SelectObject(hdc, oldBrush);
    SelectObject(hdc, oldPen);
    if (!isPreview) DeleteObject(brush);
    DeleteObject(pen);
}

/* ---------- Рисование всего окна с двойной буферизацией ---------- */
static void OnPaint(HWND hwnd)
{
    PAINTSTRUCT ps;
    HDC hdc = BeginPaint(hwnd, &ps);

    RECT client;
    GetClientRect(hwnd, &client);
    int w = client.right - client.left;
    int h = client.bottom - client.top;
    if (w <= 0 || h <= 0)
    {
        EndPaint(hwnd, &ps);
        return;
    }

    HDC memDC = CreateCompatibleDC(hdc);
    HBITMAP memBmp = CreateCompatibleBitmap(hdc, w, h);
    HGDIOBJ oldBmp = SelectObject(memDC, memBmp);

    /* Фон холста */
    HBRUSH bgBrush = CreateSolidBrush(RGB(248, 250, 252));
    FillRect(memDC, &client, bgBrush);
    DeleteObject(bgBrush);

    int canvasBottom = (h > STATUS_HEIGHT) ? (h - STATUS_HEIGHT) : h;

    /* Необязательная координатная сетка */
    if (g_showGrid)
    {
        HPEN gridPen = CreatePen(PS_SOLID, 1, RGB(228, 234, 240));
        HGDIOBJ oldPen = SelectObject(memDC, gridPen);
        for (int x = GRID_STEP; x < w; x += GRID_STEP)
        {
            MoveToEx(memDC, x, 0, NULL);
            LineTo(memDC, x, canvasBottom);
        }
        for (int y = GRID_STEP; y < canvasBottom; y += GRID_STEP)
        {
            MoveToEx(memDC, 0, y, NULL);
            LineTo(memDC, w, y);
        }
        SelectObject(memDC, oldPen);
        DeleteObject(gridPen);
    }

    /* Приветственный центральный блок, пока пользователь не нарисовал фигуры */
    if (g_shapeCount == 0 && !g_isDrawing)
    {
        RECT r = { w / 4, canvasBottom / 4, w * 3 / 4, canvasBottom * 3 / 4 };
        ShapeItem welcome;
        welcome.kind        = SHAPE_RECT;
        welcome.rect        = r;
        welcome.fillColor   = g_colors[0].fill;
        welcome.strokeColor = g_colors[0].stroke;
        DrawSingleShape(memDC, &welcome, FALSE);

        SetBkMode(memDC, TRANSPARENT);
        SetTextColor(memDC, RGB(255, 255, 255));
        DrawTextW(memDC, L"Hello, Win32!\nDrag with left mouse button to draw",
                  -1, &r, DT_CENTER | DT_VCENTER);
    }

    /* Пользовательские фигуры */
    for (int i = 0; i < g_shapeCount; ++i)
    {
        DrawSingleShape(memDC, &g_shapes[i], FALSE);
    }

    /* Предпросмотр фигуры во время перетаскивания мышью */
    if (g_isDrawing)
    {
        ShapeItem preview;
        preview.kind        = g_currentShape;
        preview.rect        = NormalizeRect(g_dragStart, g_dragEnd);
        preview.fillColor   = g_colors[g_currentColor].fill;
        preview.strokeColor = g_colors[g_currentColor].stroke;
        DrawSingleShape(memDC, &preview, TRUE);
    }

    /* Нижняя строка состояния */
    if (h > STATUS_HEIGHT)
    {
        RECT statusRect = { 0, canvasBottom, w, h };
        HBRUSH stBrush = CreateSolidBrush(RGB(232, 238, 245));
        FillRect(memDC, &statusRect, stBrush);
        DeleteObject(stBrush);

        HPEN sepPen = CreatePen(PS_SOLID, 1, RGB(195, 205, 218));
        HGDIOBJ oldPen = SelectObject(memDC, sepPen);
        MoveToEx(memDC, 0, canvasBottom, NULL);
        LineTo(memDC, w, canvasBottom);
        SelectObject(memDC, oldPen);
        DeleteObject(sepPen);

        wchar_t statusText[160];
        swprintf(statusText, 160,
                 L" Shape: %ls  |  Color: %ls  |  Grid: %ls  |  Shapes: %d/%d  |  Cursor: (%ld, %ld)",
                 ShapeName(g_currentShape),
                 g_colors[g_currentColor].name,
                 g_showGrid ? L"On" : L"Off",
                 g_shapeCount, MAX_SHAPES,
                 (long)g_cursorPos.x, (long)g_cursorPos.y);

        SetBkMode(memDC, TRANSPARENT);
        SetTextColor(memDC, RGB(30, 41, 59));
        DrawTextW(memDC, statusText, -1, &statusRect,
                  DT_LEFT | DT_VCENTER | DT_SINGLELINE);
    }

    BitBlt(hdc, 0, 0, w, h, memDC, 0, 0, SRCCOPY);

    SelectObject(memDC, oldBmp);
    DeleteObject(memBmp);
    DeleteDC(memDC);

    EndPaint(hwnd, &ps);
}

/* ---------- Оконная процедура ---------- */
static LRESULT CALLBACK WndProc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam)
{
    switch (msg)
    {
    case WM_CREATE:
        SyncMenuState(hwnd);
        return 0;

    case WM_ERASEBKGND:
        return 1;

    case WM_COMMAND:
        switch (LOWORD(wParam))
        {
        case IDM_FILE_EXIT:
            SendMessageW(hwnd, WM_CLOSE, 0, 0);
            return 0;

        case IDM_FILE_CLEAR:
            g_shapeCount = 0;
            InvalidateRect(hwnd, NULL, FALSE);
            return 0;

        case IDM_EDIT_UNDO:
            if (g_shapeCount > 0)
            {
                g_shapeCount--;
                InvalidateRect(hwnd, NULL, FALSE);
            }
            return 0;

        case IDM_SHAPE_RECT:
            g_currentShape = SHAPE_RECT;
            SyncMenuState(hwnd);
            InvalidateRect(hwnd, NULL, FALSE);
            return 0;

        case IDM_SHAPE_ELLIPSE:
            g_currentShape = SHAPE_ELLIPSE;
            SyncMenuState(hwnd);
            InvalidateRect(hwnd, NULL, FALSE);
            return 0;

        case IDM_SHAPE_DIAMOND:
            g_currentShape = SHAPE_DIAMOND;
            SyncMenuState(hwnd);
            InvalidateRect(hwnd, NULL, FALSE);
            return 0;

        case IDM_COLOR_BLUE:
        case IDM_COLOR_CORAL:
        case IDM_COLOR_GREEN:
        case IDM_COLOR_GOLD:
            g_currentColor = LOWORD(wParam) - IDM_COLOR_BLUE;
            SyncMenuState(hwnd);
            InvalidateRect(hwnd, NULL, FALSE);
            return 0;

        case IDM_VIEW_GRID:
            g_showGrid = !g_showGrid;
            SyncMenuState(hwnd);
            InvalidateRect(hwnd, NULL, FALSE);
            return 0;

        case IDM_HELP_ABOUT:
            DialogBoxW(GetModuleHandleW(NULL), MAKEINTRESOURCEW(IDD_ABOUT),
                       hwnd, AboutDlgProc);
            return 0;
        }
        break;

    case WM_LBUTTONDOWN:
        g_isDrawing = TRUE;
        g_dragStart.x = GET_X_LPARAM(lParam);
        g_dragStart.y = GET_Y_LPARAM(lParam);
        g_dragEnd = g_dragStart;
        g_cursorPos = g_dragStart;
        SetCapture(hwnd);
        InvalidateRect(hwnd, NULL, FALSE);
        return 0;

    case WM_MOUSEMOVE:
        g_cursorPos.x = GET_X_LPARAM(lParam);
        g_cursorPos.y = GET_Y_LPARAM(lParam);
        if (g_isDrawing)
        {
            g_dragEnd = g_cursorPos;
        }
        InvalidateRect(hwnd, NULL, FALSE);
        return 0;

    case WM_LBUTTONUP:
        if (g_isDrawing)
        {
            g_isDrawing = FALSE;
            ReleaseCapture();
            g_dragEnd.x = GET_X_LPARAM(lParam);
            g_dragEnd.y = GET_Y_LPARAM(lParam);
            RECT r = NormalizeRect(g_dragStart, g_dragEnd);
            if ((r.right - r.left) >= 4 && (r.bottom - r.top) >= 4 && g_shapeCount < MAX_SHAPES)
            {
                ShapeItem item;
                item.kind        = g_currentShape;
                item.rect        = r;
                item.fillColor   = g_colors[g_currentColor].fill;
                item.strokeColor = g_colors[g_currentColor].stroke;
                g_shapes[g_shapeCount++] = item;
            }
            InvalidateRect(hwnd, NULL, FALSE);
        }
        return 0;

    case WM_CAPTURECHANGED:
        if (g_isDrawing && (HWND)lParam != hwnd)
        {
            g_isDrawing = FALSE;
            InvalidateRect(hwnd, NULL, FALSE);
        }
        return 0;

    case WM_RBUTTONUP:
        if (g_shapeCount > 0)
        {
            g_shapeCount--;
            InvalidateRect(hwnd, NULL, FALSE);
        }
        return 0;

    case WM_PAINT:
        OnPaint(hwnd);
        return 0;

    case WM_DESTROY:
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd, msg, wParam, lParam);
}

/* ---------- Точка входа ---------- */
int WINAPI WinMain(HINSTANCE hInstance, HINSTANCE hPrevInstance,
                   LPSTR lpCmdLine, int nCmdShow)
{
    (void)hPrevInstance; (void)lpCmdLine;

    WNDCLASSEXW wc = {0};
    wc.cbSize        = sizeof(wc);
    wc.style         = CS_HREDRAW | CS_VREDRAW;
    wc.lpfnWndProc   = WndProc;
    wc.hInstance     = hInstance;
    wc.hIcon         = LoadIconW(NULL, (LPCWSTR)IDI_APPLICATION);
    wc.hCursor       = LoadCursorW(NULL, (LPCWSTR)IDC_ARROW);
    wc.hbrBackground = (HBRUSH)(COLOR_WINDOW + 1);
    wc.lpszMenuName  = MAKEINTRESOURCEW(IDR_MAINMENU);
    wc.lpszClassName = CLASS_NAME;

    if (!RegisterClassExW(&wc))
    {
        MessageBoxW(NULL, L"RegisterClassEx failed", L"Error", MB_ICONERROR);
        return 1;
    }

    HWND hwnd = CreateWindowExW(0, CLASS_NAME, L"Win32 Interactive Canvas",
                                WS_OVERLAPPEDWINDOW,
                                CW_USEDEFAULT, CW_USEDEFAULT, 720, 520,
                                NULL, NULL, hInstance, NULL);
    if (!hwnd)
    {
        MessageBoxW(NULL, L"CreateWindowEx failed", L"Error", MB_ICONERROR);
        return 1;
    }

    ShowWindow(hwnd, nCmdShow);
    UpdateWindow(hwnd);

    HACCEL hAccel = LoadAcceleratorsW(hInstance, MAKEINTRESOURCEW(IDR_ACCEL));

    MSG msg;
    while (GetMessageW(&msg, NULL, 0, 0) > 0)
    {
        if (!TranslateAcceleratorW(hwnd, hAccel, &msg))
        {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    }
    return (int)msg.wParam;
}
